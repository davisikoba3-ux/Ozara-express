import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { RiderProfile, RiderVehicleType, RiderVerificationStatus } from '../types';
import { haversineKm } from '../utils/locationDetect';

export interface GlobalRiderTrackingState {
  rider: RiderProfile | null;
  isApprovedRider: boolean;
  isTrackingLive: boolean;
  coords: { lat: number; lng: number } | null;
  lastSyncedAt: number | null;
  gpsError: string | null;
  refreshNow: () => void;
}

/**
 * Streams an approved rider's GPS coordinates continuously across EVERY page of the app
 * (not only inside the Rider Jobs map) whenever they are online or have an active job/ride.
 */
export function useGlobalRiderTracking(userUid: string | null): GlobalRiderTrackingState {
  const [rider, setRider] = useState<RiderProfile | null>(null);
  const [activeOrderIds, setActiveOrderIds] = useState<string[]>([]);
  const [activeRideIds, setActiveRideIds] = useState<string[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const lastWriteAtRef = useRef<number>(0);
  const lastWrittenCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const riderRef = useRef<RiderProfile | null>(null);
  const activeOrdersRef = useRef<string[]>([]);
  const activeRidesRef = useRef<string[]>([]);

  useEffect(() => {
    riderRef.current = rider;
  }, [rider]);

  useEffect(() => {
    activeOrdersRef.current = activeOrderIds;
  }, [activeOrderIds]);

  useEffect(() => {
    activeRidesRef.current = activeRideIds;
  }, [activeRideIds]);

  // Watch signed-in rider document
  useEffect(() => {
    if (!userUid) {
      setRider(null);
      setActiveOrderIds([]);
      setActiveRideIds([]);
      setCoords(null);
      setLastSyncedAt(null);
      setGpsError(null);
      return;
    }

    const unsub = onSnapshot(
      doc(db, 'riders', userUid),
      (snap) => {
        if (!snap.exists()) {
          setRider(null);
          return;
        }
        const d = snap.data();
        const verificationStatus: RiderVerificationStatus =
          d.verificationStatus === 'approved' || d.verificationStatus === 'rejected'
            ? d.verificationStatus
            : 'pending';
        setRider({
          id: snap.id,
          userId: d.userId || userUid,
          fullName: d.fullName || 'Rider',
          phoneNumber: d.phoneNumber || '',
          secondaryPhone: typeof d.secondaryPhone === 'string' ? d.secondaryPhone : undefined,
          ninNumber: typeof d.ninNumber === 'string' ? d.ninNumber : undefined,
          vehicleType: (d.vehicleType || 'Boda Boda') as RiderVehicleType,
          plateNumber: d.plateNumber || '',
          idFrontUrl: typeof d.idFrontUrl === 'string' ? d.idFrontUrl : undefined,
          idBackUrl: typeof d.idBackUrl === 'string' ? d.idBackUrl : undefined,
          passportPhotoUrl:
            typeof d.passportPhotoUrl === 'string' ? d.passportPhotoUrl : undefined,
          verificationStatus,
          rejectionReason:
            typeof d.rejectionReason === 'string' ? d.rejectionReason : undefined,
          isAvailable: Boolean(d.isAvailable),
          currentLat: typeof d.currentLat === 'number' ? d.currentLat : undefined,
          currentLng: typeof d.currentLng === 'number' ? d.currentLng : undefined,
          lastGpsAt: typeof d.lastGpsAt === 'number' ? d.lastGpsAt : undefined,
          completedDeliveries:
            typeof d.completedDeliveries === 'number' ? d.completedDeliveries : 0,
          totalEarned: typeof d.totalEarned === 'number' ? d.totalEarned : 0,
          createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
          updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : 0,
        });
      },
      () => {}
    );

    return () => unsub();
  }, [userUid]);

  const isApprovedRider = Boolean(rider && rider.verificationStatus === 'approved');

  // Track active order / ride IDs so an approved rider streams live route coords even while browsing other pages
  useEffect(() => {
    if (!userUid || !isApprovedRider) {
      setActiveOrderIds([]);
      setActiveRideIds([]);
      return;
    }

    const qOrders = query(
      collection(db, 'orders'),
      where('riderId', '==', userUid),
      limit(15)
    );
    const unsubOrders = onSnapshot(
      qOrders,
      (snap) => {
        const ids: string[] = [];
        snap.forEach((docSnap) => {
          const st = docSnap.data().deliveryStatus;
          if (st === 'accepted' || st === 'picked_up') ids.push(docSnap.id);
        });
        setActiveOrderIds(ids);
      },
      () => {}
    );

    const qRides = query(
      collection(db, 'rides'),
      where('driverId', '==', userUid),
      limit(15)
    );
    const unsubRides = onSnapshot(
      qRides,
      (snap) => {
        const ids: string[] = [];
        snap.forEach((docSnap) => {
          const st = docSnap.data().status;
          if (st === 'accepted' || st === 'arrived' || st === 'in_progress') ids.push(docSnap.id);
        });
        setActiveRideIds(ids);
      },
      () => {}
    );

    return () => {
      unsubOrders();
      unsubRides();
    };
  }, [userUid, isApprovedRider]);

  const shouldTrack = Boolean(
    userUid &&
      isApprovedRider &&
      (rider?.isAvailable || activeOrderIds.length > 0 || activeRideIds.length > 0)
  );

  const pushPosition = useCallback(
    async (lat: number, lng: number, force = false) => {
      const uid = userUid;
      const currentRider = riderRef.current;
      if (!uid || !currentRider || currentRider.verificationStatus !== 'approved') return;

      const cleanLat = Number(lat.toFixed(6));
      const cleanLng = Number(lng.toFixed(6));
      setCoords({ lat: cleanLat, lng: cleanLng });

      const now = Date.now();
      const elapsed = now - lastWriteAtRef.current;
      const movedKm = lastWrittenCoordsRef.current
        ? haversineKm(
            lastWrittenCoordsRef.current.lat,
            lastWrittenCoordsRef.current.lng,
            cleanLat,
            cleanLng
          )
        : 999;

      if (!force && elapsed < 10000 && (movedKm < 0.025 || elapsed < 4000)) {
        return;
      }

      lastWriteAtRef.current = now;
      lastWrittenCoordsRef.current = { lat: cleanLat, lng: cleanLng };

      try {
        await Promise.all([
          updateDoc(doc(db, 'riders', uid), {
            currentLat: cleanLat,
            currentLng: cleanLng,
            lastGpsAt: now,
            updatedAt: now,
          }),
          setDoc(doc(db, 'rider_beacons', uid), {
            riderId: uid,
            name: currentRider.fullName,
            vehicleType: currentRider.vehicleType,
            plateNumber: currentRider.plateNumber || '',
            lat: cleanLat,
            lng: cleanLng,
            isOnline: Boolean(
              currentRider.isAvailable ||
                activeOrdersRef.current.length > 0 ||
                activeRidesRef.current.length > 0
            ),
            updatedAt: now,
          }),
          ...activeOrdersRef.current.map((oid) =>
            updateDoc(doc(db, 'orders', oid), {
              riderLat: cleanLat,
              riderLng: cleanLng,
              riderUpdatedAt: now,
              updatedAt: now,
            })
          ),
          ...activeRidesRef.current.map((rid) =>
            updateDoc(doc(db, 'rides', rid), {
              driverLat: cleanLat,
              driverLng: cleanLng,
              driverUpdatedAt: now,
              updatedAt: now,
            })
          ),
        ]);
        setLastSyncedAt(now);
        setGpsError(null);
      } catch {
        // Ignore transient network drops while moving across coverage zones
      }
    },
    [userUid]
  );

  const refreshNow = useCallback(() => {
    if (!shouldTrack || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        pushPosition(pos.coords.latitude, pos.coords.longitude, true);
      },
      (err) => {
        setGpsError(err.message || 'Location permission needed for live rider tracking.');
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );
  }, [shouldTrack, pushPosition]);

  useEffect(() => {
    if (!shouldTrack) return;
    if (!navigator.geolocation) {
      setGpsError('Geolocation is unavailable in this browser.');
      return;
    }

    setGpsError(null);
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        pushPosition(pos.coords.latitude, pos.coords.longitude, false);
      },
      (err) => {
        setGpsError(err.message || 'Enable device location to keep your live rider GPS active.');
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 12000 }
    );

    // Re-sync immediately whenever rider returns to app tab/PWA foreground
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshNow();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [shouldTrack, pushPosition, refreshNow]);

  return {
    rider,
    isApprovedRider,
    isTrackingLive: Boolean(shouldTrack && !gpsError),
    coords,
    lastSyncedAt,
    gpsError,
    refreshNow,
  };
}
