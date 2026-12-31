import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  MapPin,
  Navigation,
  Phone,
  CheckCircle,
  Package,
  DollarSign,
  LocateFixed,
  Maximize2,
  Pause,
  Play,
  ChevronDown,
  ChevronUp,
  Clock,
  Settings,
  Radio,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  DeliveryOrder,
  RideRequest,
  RiderBeacon,
  RiderProfile,
  RiderVerificationStatus,
} from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  limit,
  updateDoc,
  increment,
} from 'firebase/firestore';
import { formatUGX } from '../utils/format';
import {
  formatDeliveryStatusLabel,
  formatRideStatusLabel,
  KAMPALA_CENTER,
} from '../utils/kampalaDelivery';
import { DeliveryMap, MapJobMarker, RouteMetrics } from './DeliveryMap';

interface RiderJobsViewProps {
  userUid: string | null;
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenSignup: () => void;
  onShowToast: (msg: string) => void;
}

type JobsTab = 'available' | 'active' | 'earnings';

export const RiderJobsView: React.FC<RiderJobsViewProps> = ({
  userUid,
  onBack,
  onOpenAuth,
  onOpenSignup,
  onShowToast,
}) => {
  const [rider, setRider] = useState<RiderProfile | null>(null);
  const [loadingRider, setLoadingRider] = useState(true);
  const [waitingOrders, setWaitingOrders] = useState<DeliveryOrder[]>([]);
  const [myOrders, setMyOrders] = useState<DeliveryOrder[]>([]);
  const [waitingRides, setWaitingRides] = useState<RideRequest[]>([]);
  const [myRides, setMyRides] = useState<RideRequest[]>([]);
  const [liveBeacons, setLiveBeacons] = useState<RiderBeacon[]>([]);
  const [tab, setTab] = useState<JobsTab>('available');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [gpsActive, setGpsActive] = useState(true);
  const [gpsError, setGpsError] = useState('');
  const [lastGpsSyncedAt, setLastGpsSyncedAt] = useState<number | null>(null);
  const [myCoords, setMyCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [fitAllSignal, setFitAllSignal] = useState(0);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastGpsWriteRef = useRef<number>(0);

  // Load device location immediately so the full-page map centers on the user right away
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setMyCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {},
      { enableHighAccuracy: false, timeout: 7000 }
    );
  }, []);

  // Load rider profile
  useEffect(() => {
    if (!userUid) {
      setRider(null);
      setLoadingRider(false);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'riders', userUid),
      (snap) => {
        if (snap.exists()) {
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
            vehicleType: d.vehicleType || 'Boda Boda',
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
            completedDeliveries: typeof d.completedDeliveries === 'number' ? d.completedDeliveries : 0,
            totalEarned: typeof d.totalEarned === 'number' ? d.totalEarned : 0,
            createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
            updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : 0,
          });
        } else {
          setRider(null);
        }
        setLoadingRider(false);
      },
      () => {
        setLoadingRider(false);
      }
    );
    return () => unsub();
  }, [userUid]);

  const isApprovedRider = rider?.verificationStatus === 'approved';

  // Subscribe to waiting jobs and rider's assigned orders once admin-approved
  useEffect(() => {
    if (!userUid || !rider || !isApprovedRider) {
      setWaitingOrders([]);
      setMyOrders([]);
      return;
    }

    const qWaiting = query(
      collection(db, 'orders'),
      where('deliveryStatus', '==', 'waiting_for_rider'),
      limit(30)
    );
    const unsubWaiting = onSnapshot(
      qWaiting,
      (snap) => {
        const list: DeliveryOrder[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...(docSnap.data() as Omit<DeliveryOrder, 'id'>) });
        });
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setWaitingOrders(list);
        if (list.length > 0 && !selectedJobId) {
          setSelectedJobId(list[0].id);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    const qMine = query(
      collection(db, 'orders'),
      where('riderId', '==', userUid),
      limit(50)
    );
    const unsubMine = onSnapshot(
      qMine,
      (snap) => {
        const list: DeliveryOrder[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...(docSnap.data() as Omit<DeliveryOrder, 'id'>) });
        });
        list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        setMyOrders(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    return () => {
      unsubWaiting();
      unsubMine();
    };
  }, [userUid, Boolean(rider), isApprovedRider]);

  // Subscribe to waiting passenger pickup rides and rider's assigned rides once admin-approved
  useEffect(() => {
    if (!userUid || !rider || !isApprovedRider) {
      setWaitingRides([]);
      setMyRides([]);
      return;
    }

    const qSearchingRides = query(
      collection(db, 'rides'),
      where('status', '==', 'searching'),
      limit(30)
    );
    const unsubSearching = onSnapshot(
      qSearchingRides,
      (snap) => {
        const list: RideRequest[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...(docSnap.data() as Omit<RideRequest, 'id'>) });
        });
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setWaitingRides(list);
      },
      () => {}
    );

    const qMyRides = query(
      collection(db, 'rides'),
      where('driverId', '==', userUid),
      limit(50)
    );
    const unsubMyRides = onSnapshot(
      qMyRides,
      (snap) => {
        const list: RideRequest[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...(docSnap.data() as Omit<RideRequest, 'id'>) });
        });
        list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        setMyRides(list);
      },
      () => {}
    );

    return () => {
      unsubSearching();
      unsubMyRides();
    };
  }, [userUid, Boolean(rider), isApprovedRider]);

  // Subscribe to live GPS beacons of all online bikes & drivers
  useEffect(() => {
    const qBeacons = query(
      collection(db, 'rider_beacons'),
      where('isOnline', '==', true),
      limit(50)
    );
    const unsubBeacons = onSnapshot(
      qBeacons,
      (snap) => {
        const list: RiderBeacon[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            riderId: String(data.riderId || d.id),
            name: String(data.name || 'Rider'),
            vehicleType: (data.vehicleType as RiderBeacon['vehicleType']) || 'Boda Boda',
            plateNumber: typeof data.plateNumber === 'string' ? data.plateNumber : undefined,
            lat: Number(data.lat) || KAMPALA_CENTER.lat,
            lng: Number(data.lng) || KAMPALA_CENTER.lng,
            isOnline: Boolean(data.isOnline),
            updatedAt: Number(data.updatedAt) || Date.now(),
          };
        });
        setLiveBeacons(list);
      },
      () => {}
    );
    return () => unsubBeacons();
  }, []);

  // Automatically enable always-streaming GPS whenever approved rider is online
  useEffect(() => {
    if (isApprovedRider && rider?.isAvailable) {
      setGpsActive(true);
    } else if (!isApprovedRider) {
      setGpsActive(false);
    }
  }, [isApprovedRider, rider?.isAvailable]);

  const activeRide = useMemo(
    () =>
      myRides.find(
        (r) => r.status === 'accepted' || r.status === 'arrived' || r.status === 'in_progress'
      ) || null,
    [myRides]
  );

  const completedRides = useMemo(
    () => myRides.filter((r) => r.status === 'completed'),
    [myRides]
  );

  const activeJobs = useMemo(
    () => myOrders.filter((o) => o.deliveryStatus === 'accepted' || o.deliveryStatus === 'picked_up'),
    [myOrders]
  );

  const completedJobs = useMemo(
    () => myOrders.filter((o) => o.deliveryStatus === 'delivered'),
    [myOrders]
  );

  const activeOrder = activeJobs[0] || null;
  const selectedWaitingOrder = useMemo(
    () => waitingOrders.find((o) => o.id === selectedJobId) || waitingOrders[0] || null,
    [waitingOrders, selectedJobId]
  );
  const selectedWaitingRide = useMemo(
    () => waitingRides.find((r) => r.id === selectedJobId) || null,
    [waitingRides, selectedJobId]
  );

  // Auto-switch to active tab when rider has an active job or ride on load
  const autoSwitchedRef = useRef(false);
  useEffect(() => {
    if (!autoSwitchedRef.current && (activeOrder || activeRide)) {
      autoSwitchedRef.current = true;
      setTab('active');
    }
  }, [activeOrder?.id, activeRide?.id]);

  // Clear stale route metrics when switching focused job
  useEffect(() => {
    setRouteMetrics(null);
  }, [tab, selectedWaitingOrder?.id, selectedWaitingRide?.id, activeOrder?.id, activeRide?.id]);

  const computedTotalEarned = useMemo(() => {
    const fromOrders = completedJobs.reduce((sum, o) => sum + (o.deliveryFee || 0), 0);
    const fromRides = completedRides.reduce((sum, r) => sum + (r.fareUgx || 0), 0);
    return Math.max(rider?.totalEarned || 0, fromOrders + fromRides);
  }, [completedJobs, completedRides, rider?.totalEarned]);

  const computedCompletedCount = useMemo(
    () => Math.max(rider?.completedDeliveries || 0, completedJobs.length + completedRides.length),
    [completedJobs.length, completedRides.length, rider?.completedDeliveries]
  );

  const pushRiderCoords = async (
    orderId: string | null,
    rideId: string | null,
    lat: number,
    lng: number
  ) => {
    const now = Date.now();
    setMyCoords({ lat, lng });
    try {
      if (orderId) {
        await updateDoc(doc(db, 'orders', orderId), {
          riderLat: lat,
          riderLng: lng,
          riderUpdatedAt: now,
          updatedAt: now,
        });
      }
      if (rideId) {
        await updateDoc(doc(db, 'rides', rideId), {
          driverLat: lat,
          driverLng: lng,
          driverUpdatedAt: now,
          updatedAt: now,
        });
      }
      if (userUid && rider && rider.verificationStatus === 'approved') {
        await updateDoc(doc(db, 'riders', userUid), {
          currentLat: lat,
          currentLng: lng,
          lastGpsAt: now,
          updatedAt: now,
        });
        await setDoc(doc(db, 'rider_beacons', userUid), {
          riderId: userUid,
          name: rider.fullName,
          vehicleType: rider.vehicleType,
          plateNumber: rider.plateNumber || '',
          lat,
          lng,
          isOnline: rider.isAvailable,
          updatedAt: now,
        });
      }
      setLastGpsSyncedAt(now);
    } catch {
      // non-blocking during transient GPS updates
    }
  };

  // Always-streaming GPS watcher (streams to rider_beacons + active order/ride every 3.5s)
  useEffect(() => {
    if (!gpsActive || !userUid || !rider || !isApprovedRider) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!navigator.geolocation) {
      setGpsError('Geolocation unavailable.');
      setGpsActive(false);
      return;
    }

    setGpsError('');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        setMyCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        if (now - lastGpsWriteRef.current < 3500) return;
        lastGpsWriteRef.current = now;
        pushRiderCoords(
          activeOrder?.id || null,
          activeRide?.id || null,
          pos.coords.latitude,
          pos.coords.longitude
        );
      },
      (err) => {
        setGpsError(err.message || 'Location permission denied.');
        setGpsActive(false);
      },
      { enableHighAccuracy: true, maximumAge: 2500, timeout: 10000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [gpsActive, activeOrder?.id, activeRide?.id, userUid, Boolean(rider), isApprovedRider, rider?.isAvailable]);

  const handleAcceptJob = async (order: DeliveryOrder) => {
    if (!userUid || !rider) return;
    setBusyId(order.id);
    const now = Date.now();
    const startLat = myCoords?.lat ?? rider.currentLat ?? order.pickupLat;
    const startLng = myCoords?.lng ?? rider.currentLng ?? order.pickupLng;

    try {
      await updateDoc(doc(db, 'orders', order.id), {
        deliveryStatus: 'accepted',
        riderId: userUid,
        riderName: rider.fullName,
        riderPhone: rider.phoneNumber,
        riderLat: startLat,
        riderLng: startLng,
        riderUpdatedAt: now,
        updatedAt: now,
      });
      setTab('active');
      setPanelOpen(true);
      setGpsActive(true);
      onShowToast('Job accepted — live GPS tracking active');

      navigator.geolocation?.getCurrentPosition(
        (pos) => pushRiderCoords(order.id, null, pos.coords.latitude, pos.coords.longitude),
        () => {}
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAcceptRide = async (ride: RideRequest) => {
    if (!userUid || !rider) return;
    setBusyId(ride.id);
    const now = Date.now();
    const startLat = myCoords?.lat ?? rider.currentLat ?? ride.pickupLat;
    const startLng = myCoords?.lng ?? rider.currentLng ?? ride.pickupLng;
    try {
      await updateDoc(doc(db, 'rides', ride.id), {
        status: 'accepted',
        driverId: userUid,
        driverName: rider.fullName,
        driverPhone: rider.phoneNumber,
        driverPlate: rider.plateNumber || '',
        driverLat: startLat,
        driverLng: startLng,
        driverUpdatedAt: now,
        updatedAt: now,
      });
      setTab('active');
      setPanelOpen(true);
      setGpsActive(true);
      onShowToast('Passenger pickup accepted — streaming live GPS!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rides/${ride.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateRideStatus = async (
    ride: RideRequest,
    nextStatus: 'arrived' | 'in_progress' | 'completed'
  ) => {
    if (!userUid || !rider) return;
    setBusyId(ride.id);
    const now = Date.now();
    try {
      await updateDoc(doc(db, 'rides', ride.id), {
        status: nextStatus,
        driverLat:
          myCoords?.lat ??
          ride.driverLat ??
          (nextStatus === 'completed' ? ride.dropoffLat : ride.pickupLat),
        driverLng:
          myCoords?.lng ??
          ride.driverLng ??
          (nextStatus === 'completed' ? ride.dropoffLng : ride.pickupLng),
        driverUpdatedAt: now,
        updatedAt: now,
      });
      if (nextStatus === 'completed') {
        await updateDoc(doc(db, 'riders', userUid), {
          completedDeliveries: increment(1),
          totalEarned: increment(ride.fareUgx),
          updatedAt: now,
        });
        setTab('earnings');
        onShowToast(`Trip completed! +${formatUGX(ride.fareUgx)}`);
      } else {
        onShowToast(
          nextStatus === 'arrived'
            ? 'Passenger notified that you arrived'
            : 'Trip started!'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rides/${ride.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateOrderStatus = async (
    order: DeliveryOrder,
    nextStatus: 'picked_up' | 'delivered'
  ) => {
    if (!userUid || !rider) return;
    setBusyId(order.id);
    const now = Date.now();
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        deliveryStatus: nextStatus,
        riderLat: myCoords?.lat ?? order.riderLat ?? (nextStatus === 'picked_up' ? order.pickupLat : order.dropoffLat),
        riderLng: myCoords?.lng ?? order.riderLng ?? (nextStatus === 'picked_up' ? order.pickupLng : order.dropoffLng),
        riderUpdatedAt: now,
        updatedAt: now,
      });

      if (nextStatus === 'delivered') {
        setGpsActive(false);
        await updateDoc(doc(db, 'riders', userUid), {
          completedDeliveries: increment(1),
          totalEarned: increment(order.deliveryFee),
          updatedAt: now,
        });
        setTab('earnings');
        onShowToast(`Delivered! +${formatUGX(order.deliveryFee)}`);
      } else {
        onShowToast('Marked Picked Up');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsError('GPS unavailable in this browser.');
      return;
    }
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setMyCoords({ lat, lng });
        setRecenterSignal((n) => n + 1);
        if (activeOrder || activeRide) {
          await pushRiderCoords(activeOrder?.id || null, activeRide?.id || null, lat, lng);
          onShowToast('Live location updated');
        }
      },
      (err) => {
        setGpsError(err.message || 'Location permission denied.');
        setMyCoords(KAMPALA_CENTER);
        setRecenterSignal((n) => n + 1);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleAvailability = async () => {
    if (!userUid || !rider) return;
    if (rider.verificationStatus !== 'approved') {
      onShowToast('Admin approval required before going online');
      onOpenSignup();
      return;
    }
    const next = !rider.isAvailable;
    const now = Date.now();
    try {
      await updateDoc(doc(db, 'riders', userUid), {
        isAvailable: next,
        updatedAt: now,
      });
      await setDoc(doc(db, 'rider_beacons', userUid), {
        riderId: userUid,
        name: rider.fullName,
        vehicleType: rider.vehicleType,
        plateNumber: rider.plateNumber || '',
        lat: myCoords?.lat ?? rider.currentLat ?? KAMPALA_CENTER.lat,
        lng: myCoords?.lng ?? rider.currentLng ?? KAMPALA_CENTER.lng,
        isOnline: next,
        updatedAt: now,
      });
      setGpsActive(next);
      onShowToast(next ? 'Online · Streaming Live GPS Everywhere' : 'You are Offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `riders/${userUid}`);
    }
  };

  // Build map markers & active route based on current view
  const jobMarkers = useMemo<MapJobMarker[]>(() => {
    if (tab === 'active' && (activeOrder || activeRide)) return [];
    const orderPins: MapJobMarker[] = waitingOrders.map((o) => ({
      id: o.id,
      pickupLat: o.pickupLat,
      pickupLng: o.pickupLng,
      pickupLabel: o.pickupArea,
      dropoffLat: o.dropoffLat,
      dropoffLng: o.dropoffLng,
      dropoffLabel: o.dropoffArea,
      title: `Delivery: ${o.listingTitle}`,
      feeUgx: o.deliveryFee,
    }));
    const ridePins: MapJobMarker[] = waitingRides.map((r) => ({
      id: r.id,
      pickupLat: r.pickupLat,
      pickupLng: r.pickupLng,
      pickupLabel: r.pickupArea,
      dropoffLat: r.dropoffLat,
      dropoffLng: r.dropoffLng,
      dropoffLabel: r.dropoffArea,
      title: `Pickup (${r.vehicleType}): ${r.passengerName}`,
      feeUgx: r.fareUgx,
    }));
    return [...ridePins, ...orderPins];
  }, [tab, activeOrder, activeRide, waitingOrders, waitingRides]);

  const focusedRoute =
    tab === 'active' && activeRide
      ? activeRide
      : tab === 'active' && activeOrder
      ? activeOrder
      : selectedWaitingRide || selectedWaitingOrder;

  const focusedOrder = tab === 'active' && activeOrder ? activeOrder : selectedWaitingOrder;

  const liveRiderLat =
    tab === 'active' && activeRide?.driverLat != null
      ? activeRide.driverLat
      : tab === 'active' && activeOrder?.riderLat != null
      ? activeOrder.riderLat
      : myCoords?.lat ?? rider?.currentLat ?? KAMPALA_CENTER.lat;
  const liveRiderLng =
    tab === 'active' && activeRide?.driverLng != null
      ? activeRide.driverLng
      : tab === 'active' && activeOrder?.riderLng != null
      ? activeOrder.riderLng
      : myCoords?.lng ?? rider?.currentLng ?? KAMPALA_CENTER.lng;

  return (
    <div className="fixed inset-0 w-screen h-dvh bg-zinc-100 dark:bg-zinc-950 overflow-hidden z-40">
      {/* FULL-PAGE OPENSTREETMAP CANVAS */}
      <DeliveryMap
        pickupLat={focusedRoute?.pickupLat}
        pickupLng={focusedRoute?.pickupLng}
        pickupLabel={focusedRoute?.pickupArea}
        dropoffLat={focusedRoute?.dropoffLat}
        dropoffLng={focusedRoute?.dropoffLng}
        dropoffLabel={focusedRoute?.dropoffArea}
        riderLat={liveRiderLat}
        riderLng={liveRiderLng}
        riderLabel={rider?.fullName || 'You'}
        trackingCollection={
          tab === 'active' && activeRide
            ? 'rides'
            : tab === 'active' && activeOrder
            ? 'orders'
            : undefined
        }
        trackingDocId={
          tab === 'active' && activeRide
            ? activeRide.id
            : tab === 'active' && activeOrder
            ? activeOrder.id
            : null
        }
        liveBeacons={liveBeacons.filter((b) => b.riderId !== userUid)}
        enable3DToggle={true}
        controlsTopClassName="top-16"
        jobMarkers={jobMarkers}
        selectedJobId={focusedRoute?.id || null}
        onSelectJob={(id) => {
          setSelectedJobId(id);
          setTab('available');
          setPanelOpen(true);
        }}
        onRouteCalculated={setRouteMetrics}
        recenterSignal={recenterSignal}
        fitAllSignal={fitAllSignal}
        heightClassName="h-full w-full"
        rounded={false}
        borderless={true}
      />

      {/* TOP FLOATING DISPATCH BAR */}
      <div className="fixed top-3 left-3 right-3 z-[500] flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-700/90 shadow-lg flex items-center justify-center text-zinc-900 dark:text-white hover:bg-white dark:hover:bg-zinc-800 transition cursor-pointer shrink-0"
            aria-label="Back to marketplace"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {rider && isApprovedRider && (
            <button
              type="button"
              onClick={handleToggleAvailability}
              className="h-10 px-3.5 rounded-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-700/90 shadow-lg flex items-center gap-2 text-xs font-bold text-zinc-950 dark:text-white cursor-pointer shrink-0"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  rider.isAvailable ? 'bg-[#00B53F]' : 'bg-zinc-400'
                }`}
              />
              <span>{rider.isAvailable ? 'Online' : 'Offline'}</span>
            </button>
          )}
        </div>

        {/* Center/Right Floating Stats & Profile Button */}
        <div className="flex items-center gap-2 pointer-events-auto shrink-0">
          {rider && (
            <button
              type="button"
              onClick={() => {
                setTab('earnings');
                setPanelOpen(true);
              }}
              className="h-10 px-3.5 rounded-full bg-zinc-950/92 dark:bg-white/95 backdrop-blur-md text-white dark:text-zinc-950 shadow-lg flex items-center gap-1.5 text-xs font-mono tabular-nums font-bold cursor-pointer"
            >
              <DollarSign className="w-3.5 h-3.5 text-[#00B53F]" />
              <span>{formatUGX(computedTotalEarned)}</span>
            </button>
          )}
          {rider && (
            <button
              type="button"
              onClick={onOpenSignup}
              className="w-10 h-10 rounded-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-700/90 shadow-lg flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-800 transition cursor-pointer"
              aria-label="Rider profile settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* RIGHT FLOATING MAP TOOLS (stacked cleanly below the 2D / 3D toggle) */}
      <div className="fixed right-3 top-28 z-[500] flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={handleLocateMe}
          title="Center on my GPS location"
          aria-label="Center on my GPS location"
          className="w-10 h-10 rounded-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-700/90 shadow-lg flex items-center justify-center text-[#00B53F] hover:bg-white dark:hover:bg-zinc-800 transition cursor-pointer"
        >
          <LocateFixed className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setFitAllSignal((n) => n + 1)}
          title="Fit all jobs on map"
          aria-label="Fit all jobs on map"
          className="w-10 h-10 rounded-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-700/90 shadow-lg flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-800 transition cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* FLOATING RIDER MODE BROADCAST BUTTON (Bottom-Right on Desktop) */}
      {rider && isApprovedRider && (
        <div className="hidden md:flex fixed right-4 bottom-8 z-[500] flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !gpsActive;
              setGpsActive(next);
              onShowToast(
                next ? 'Live GPS broadcast started' : 'Live GPS broadcast stopped'
              );
            }}
            className={`h-10 px-4 rounded-full shadow-xl border backdrop-blur-md inline-flex items-center gap-2 text-xs font-bold transition cursor-pointer ${
              gpsActive
                ? 'bg-red-600 hover:bg-red-700 border-red-500 text-white'
                : 'bg-zinc-950/95 hover:bg-zinc-900 border-zinc-700 text-white'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${gpsActive ? 'animate-pulse' : 'text-[#00B53F]'}`} />
            <span>
              {gpsActive ? 'Stop Live GPS Broadcast' : 'Start Live GPS Broadcast'}
            </span>
          </button>
          {lastGpsSyncedAt && (
            <span className="px-2.5 py-1 rounded-full bg-white/90 dark:bg-zinc-900/90 text-[10px] font-mono text-zinc-700 dark:text-zinc-300 shadow border border-zinc-200/80 dark:border-zinc-800">
              Synced {new Date(lastGpsSyncedAt).toLocaleTimeString()}
            </span>
          )}
        </div>
      )}

      {/* LIVE ROUTE ETA PILL (when route calculated on map) */}
      {routeMetrics && focusedOrder && (
        <div className="hidden md:flex fixed top-16 left-1/2 -translate-x-1/2 z-[500] bg-zinc-950/90 dark:bg-zinc-900/95 backdrop-blur-md text-white px-4 py-2 rounded-full shadow-lg items-center gap-3 text-xs border border-white/10">
          <span className="font-mono tabular-nums font-bold text-[#00B53F]">
            {routeMetrics.durationMin} min
          </span>
          <span className="text-zinc-400">·</span>
          <span className="font-mono tabular-nums">
            {routeMetrics.distanceKm} km
          </span>
          <span className="text-zinc-400">·</span>
          <span className="text-zinc-300 truncate max-w-[180px]">
            {focusedOrder.pickupArea} → {focusedOrder.dropoffArea}
          </span>
        </div>
      )}

      {/* UN-SIGNED / UNREGISTERED FLOATING CALLOUT (STILL FULL-PAGE MAP!) */}
      {(!userUid || (!loadingRider && !rider)) && (
        <div className="fixed bottom-4 left-3 right-3 md:left-4 md:right-auto md:w-[370px] z-[500] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5 space-y-3.5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#00B53F] text-white flex items-center justify-center shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold text-zinc-950 dark:text-white leading-tight">
                {userUid ? 'Verify Account to Take Jobs' : 'Ozara Live Rider Map'}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                ID Front/Back, Passport &amp; 2 phones required for rider approval
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={userUid ? onOpenSignup : onOpenAuth}
            className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            {userUid ? 'Complete Rider Verification' : 'Sign in to Start Riding'}
          </button>
        </div>
      )}

      {/* PENDING OR REJECTED RIDER KYC LOCK CALLOUT */}
      {rider && !isApprovedRider && (
        <div className="fixed bottom-4 left-3 right-3 md:left-4 md:right-auto md:w-[385px] z-[500] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5 space-y-3.5">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                rider.verificationStatus === 'rejected'
                  ? 'bg-red-100 dark:bg-red-950/70 text-red-600 dark:text-red-400'
                  : 'bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400'
              }`}
            >
              {rider.verificationStatus === 'rejected' ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-sm font-bold text-zinc-950 dark:text-white leading-tight">
                {rider.verificationStatus === 'rejected'
                  ? 'Rider Verification Rejected'
                  : 'Admin Photo Verification Pending'}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                {rider.verificationStatus === 'rejected'
                  ? rider.rejectionReason ||
                    'Please retake clear, unblurred Front ID, Back ID, and Passport photos.'
                  : 'Ozara Admin is reviewing your Front ID, Back ID, Passport photo, and phone contacts. Live dispatch unlocks once approved.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSignup}
            className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            {rider.verificationStatus === 'rejected'
              ? 'Update Photos & Resubmit'
              : 'View Verification Status'}
          </button>
        </div>
      )}

      {/* APPROVED REGISTERED RIDER FLOATING DRAWER (Desktop Left Panel / Mobile Bottom Sheet) */}
      {rider && isApprovedRider && (
        <aside
          className={`fixed z-[500] bg-white/96 dark:bg-zinc-900/96 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-800 shadow-2xl flex flex-col transition-all duration-200
            bottom-0 left-0 right-0 rounded-t-3xl md:rounded-2xl md:bottom-4 md:left-4 md:right-auto md:w-[376px] md:top-16
            ${panelOpen ? 'max-h-[58dvh] md:max-h-none' : 'max-h-[68px] md:bottom-auto md:max-h-[58px]'}`}
        >
          {/* Sheet Header / Mobile Drag Handle */}
          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            className="w-full px-4 pt-2.5 pb-2.5 flex items-center justify-between gap-2 shrink-0 cursor-pointer border-b border-zinc-100 dark:border-zinc-800"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="md:hidden w-8 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700 absolute top-2 left-1/2 -translate-x-1/2" />
              <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-950 dark:text-white pt-1 md:pt-0">
                <Bike className="w-4 h-4 text-[#00B53F]" />
                <span>
                  {tab === 'available'
                    ? `${waitingRides.length + waitingOrders.length} Waiting`
                    : tab === 'active'
                    ? activeRide
                      ? formatRideStatusLabel(activeRide.status)
                      : activeOrder
                      ? formatDeliveryStatusLabel(activeOrder.deliveryStatus)
                      : 'Active Trip'
                    : `${computedCompletedCount} Completed`}
                </span>
              </div>
              {routeMetrics && focusedRoute && (
                <span className="md:hidden font-mono tabular-nums text-[11px] font-bold text-[#00B53F] pt-1">
                  · {routeMetrics.durationMin}m ({routeMetrics.distanceKm} km)
                </span>
              )}
            </div>
            <span className="text-zinc-500 dark:text-zinc-400 pt-1 md:pt-0">
              {panelOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </span>
          </button>

          {panelOpen && (
            <>
              {/* Compact Underline Tabs */}
              <div className="flex items-center gap-4 px-4 border-b border-zinc-100 dark:border-zinc-800 shrink-0">
                {(
                  [
                    {
                      id: 'available',
                      label: 'Jobs',
                      count: waitingRides.length + waitingOrders.length,
                    },
                    {
                      id: 'active',
                      label: 'Active',
                      count: activeJobs.length + (activeRide ? 1 : 0),
                    },
                    {
                      id: 'earnings',
                      label: 'Earnings',
                      count: completedJobs.length + completedRides.length,
                    },
                  ] as const
                ).map((t) => {
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={`py-2.5 border-b-2 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                        active
                          ? 'border-[#00B53F] text-zinc-950 dark:text-white'
                          : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{t.label}</span>
                      <span className="font-mono tabular-nums text-[10px] text-zinc-400">
                        {t.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Sheet Content */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                {/* AVAILABLE JOBS */}
                {tab === 'available' && (
                  <>
                    <div className="md:hidden p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const next = !gpsActive;
                          setGpsActive(next);
                          onShowToast(
                            next ? 'Live GPS broadcast started' : 'Live GPS broadcast stopped'
                          );
                        }}
                        className={`w-full py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          gpsActive
                            ? 'bg-red-600 hover:bg-red-700 text-white'
                            : 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                        }`}
                      >
                        <Radio className={`w-3.5 h-3.5 ${gpsActive ? 'animate-pulse' : 'text-[#00B53F]'}`} />
                        <span>
                          {gpsActive ? 'Stop Live GPS Broadcast' : 'Start Live GPS Broadcast'}
                        </span>
                      </button>
                      {lastGpsSyncedAt && (
                        <div className="text-[10px] font-mono text-center text-zinc-500">
                          Synced {new Date(lastGpsSyncedAt).toLocaleTimeString()}
                        </div>
                      )}
                    </div>

                    {waitingRides.map((ride) => {
                      const isSelected = selectedWaitingRide?.id === ride.id;
                      return (
                        <div
                          key={ride.id}
                          onClick={() => setSelectedJobId(ride.id)}
                          className={`rounded-xl border p-3.5 space-y-2.5 transition cursor-pointer ${
                            isSelected
                              ? 'border-[#0F6FFF] bg-blue-50/50 dark:bg-blue-950/30'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-[#0F6FFF]/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F6FFF]">
                                Passenger Pickup · {ride.vehicleType}
                              </span>
                              <h3 className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                                {ride.passengerName}
                              </h3>
                              <p className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                                {ride.distanceKm} km trip
                              </p>
                            </div>
                            <div className="font-mono tabular-nums text-sm font-bold text-[#00B53F] shrink-0">
                              {formatUGX(ride.fareUgx)}
                            </div>
                          </div>

                          <div className="space-y-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                            <div className="flex items-center gap-2">
                              <span className="w-4 h-4 rounded-full bg-zinc-950 text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                                P
                              </span>
                              <span className="truncate">{ride.pickupArea}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="w-4 h-4 rounded-full bg-[#00B53F] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                                D
                              </span>
                              <span className="truncate">{ride.dropoffArea}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={busyId === ride.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAcceptRide(ride);
                            }}
                            className="w-full bg-[#0F6FFF] hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>{busyId === ride.id ? 'Accepting...' : 'Accept Pickup'}</span>
                          </button>
                        </div>
                      );
                    })}

                    {waitingOrders.length === 0 && waitingRides.length === 0 ? (
                      <div className="py-10 px-4 text-center space-y-1.5">
                        <Package className="w-7 h-7 text-zinc-400 mx-auto" />
                        <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                          Watching Kampala for rides & deliveries
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Waiting passenger pickups and parcel drops will appear here in real time.
                        </p>
                      </div>
                    ) : (
                      waitingOrders.map((order) => {
                        const isSelected = selectedWaitingOrder?.id === order.id;
                        return (
                          <div
                            key={order.id}
                            onClick={() => setSelectedJobId(order.id)}
                            className={`rounded-xl border p-3.5 space-y-3 transition cursor-pointer ${
                              isSelected
                                ? 'border-[#00B53F] bg-emerald-50/40 dark:bg-emerald-950/25'
                                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <h3 className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                                  {order.listingTitle}
                                </h3>
                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums mt-0.5">
                                  {isSelected && routeMetrics
                                    ? `${routeMetrics.distanceKm} km · ${routeMetrics.durationMin} min`
                                    : `${order.distanceKm} km est.`}
                                </p>
                              </div>
                              <div className="font-mono tabular-nums text-sm font-bold text-[#00B53F] shrink-0">
                                {formatUGX(order.deliveryFee)}
                              </div>
                            </div>

                            <div className="space-y-1.5 text-[11px] text-zinc-700 dark:text-zinc-300">
                              <div className="flex items-center gap-2">
                                <span className="w-4 h-4 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[9px] font-bold flex items-center justify-center shrink-0">
                                  P
                                </span>
                                <span className="truncate">{order.pickupArea}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="w-4 h-4 rounded-full bg-[#00B53F] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                                  D
                                </span>
                                <span className="truncate">{order.dropoffArea}</span>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAcceptJob(order);
                              }}
                              className="w-full bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              <span>{busyId === order.id ? 'Assigning...' : 'Accept Job'}</span>
                            </button>
                          </div>
                        );
                      })
                    )}
                  </>
                )}

                {/* ACTIVE TRIP / DELIVERY */}
                {tab === 'active' && (
                  <>
                    {activeRide ? (
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-zinc-100 dark:border-zinc-800">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[#0F6FFF]">
                              Passenger Pickup · {formatRideStatusLabel(activeRide.status)}
                            </div>
                            <h2 className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                              {activeRide.passengerName}
                            </h2>
                          </div>
                          <div className="font-mono tabular-nums text-base font-bold text-[#00B53F] shrink-0">
                            {formatUGX(activeRide.fareUgx)}
                          </div>
                        </div>

                        <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="text-[10px] text-zinc-500">
                              Pickup: {activeRide.pickupArea}
                            </div>
                            <div className="font-semibold text-zinc-900 dark:text-white truncate">
                              Drop-off: {activeRide.dropoffArea}
                            </div>
                          </div>
                          <a
                            href={`tel:${activeRide.passengerPhone.replace(/\s+/g, '')}`}
                            className="px-2.5 py-1.5 rounded-lg bg-[#00B53F] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                          >
                            <Phone className="w-3 h-3" />
                            Call
                          </a>
                        </div>

                        <div className="space-y-2">
                          {activeRide.status === 'accepted' && (
                            <button
                              type="button"
                              disabled={busyId === activeRide.id}
                              onClick={() => handleUpdateRideStatus(activeRide, 'arrived')}
                              className="w-full bg-[#0F6FFF] text-white py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                            >
                              I Have Arrived at Pickup
                            </button>
                          )}
                          {(activeRide.status === 'accepted' || activeRide.status === 'arrived') && (
                            <button
                              type="button"
                              disabled={busyId === activeRide.id}
                              onClick={() => handleUpdateRideStatus(activeRide, 'in_progress')}
                              className="w-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                            >
                              Passenger Picked Up · Start Trip
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === activeRide.id}
                            onClick={() => handleUpdateRideStatus(activeRide, 'completed')}
                            className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle className="w-4 h-4" />
                            Complete Trip (+{formatUGX(activeRide.fareUgx)})
                          </button>
                        </div>
                      </div>
                    ) : !activeOrder ? (
                      <div className="py-10 px-4 text-center space-y-2.5">
                        <Navigation className="w-7 h-7 text-zinc-400 mx-auto" />
                        <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                          No active drop or pickup right now
                        </p>
                        <button
                          type="button"
                          onClick={() => setTab('available')}
                          className="px-4 py-2 rounded-xl bg-[#00B53F] text-white text-xs font-semibold cursor-pointer"
                        >
                          View Waiting Jobs
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-zinc-100 dark:border-zinc-800">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[#00B53F]">
                              {formatDeliveryStatusLabel(activeOrder.deliveryStatus)}
                            </div>
                            <h2 className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                              {activeOrder.listingTitle}
                            </h2>
                          </div>
                          <div className="font-mono tabular-nums text-base font-bold text-[#00B53F] shrink-0">
                            {formatUGX(activeOrder.deliveryFee)}
                          </div>
                        </div>

                        {/* GPS Broadcast Control */}
                        <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
                              <Radio className={`w-3.5 h-3.5 ${gpsActive ? 'text-red-500 animate-pulse' : 'text-zinc-400'}`} />
                              <span>{gpsActive ? 'Broadcasting Live GPS' : 'GPS Broadcast Off'}</span>
                            </span>
                            {lastGpsSyncedAt && (
                              <span className="text-[10px] font-mono text-zinc-500">
                                {new Date(lastGpsSyncedAt).toLocaleTimeString()}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setGpsActive((v) => !v)}
                            className={`w-full py-2 px-3 rounded-lg font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                              gpsActive
                                ? 'bg-red-600 hover:bg-red-700 text-white'
                                : 'bg-[#00B53F] hover:bg-[#009b35] text-white'
                            }`}
                          >
                            {gpsActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            <span>
                              {gpsActive ? 'Stop Live GPS Broadcast' : 'Start Live GPS Broadcast'}
                            </span>
                          </button>
                        </div>

                        {gpsError && (
                          <p className="text-[11px] text-amber-600 dark:text-amber-400">{gpsError}</p>
                        )}

                        {/* Pickup & Dropoff Contacts */}
                        <div className="space-y-2 text-xs">
                          <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] font-semibold text-zinc-500 flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                <span>Pickup · {activeOrder.pickupArea}</span>
                              </div>
                              <div className="font-semibold text-zinc-950 dark:text-white truncate">
                                {activeOrder.sellerName}
                              </div>
                            </div>
                            <a
                              href={`tel:${activeOrder.sellerPhone.replace(/\s+/g, '')}`}
                              className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[#00B53F] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                            >
                              <Phone className="w-3 h-3" />
                              <span>Call</span>
                            </a>
                          </div>

                          <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] font-semibold text-[#00B53F] flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                <span>Drop-off · {activeOrder.dropoffArea}</span>
                              </div>
                              <div className="font-semibold text-zinc-950 dark:text-white truncate">
                                {activeOrder.buyerName}
                              </div>
                            </div>
                            <a
                              href={`tel:${activeOrder.buyerPhone.replace(/\s+/g, '')}`}
                              className="px-2.5 py-1.5 rounded-lg bg-[#00B53F] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                            >
                              <Phone className="w-3 h-3" />
                              <span>Call</span>
                            </a>
                          </div>
                        </div>

                        <div className="space-y-2 pt-1">
                          {activeOrder.deliveryStatus === 'accepted' && (
                            <button
                              type="button"
                              disabled={busyId === activeOrder.id}
                              onClick={() => handleUpdateOrderStatus(activeOrder, 'picked_up')}
                              className="w-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer"
                            >
                              Mark Picked Up
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === activeOrder.id}
                            onClick={() => handleUpdateOrderStatus(activeOrder, 'delivered')}
                            className="w-full bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <CheckCircle className="w-4 h-4" />
                            <span>Mark Delivered (+{formatUGX(activeOrder.deliveryFee)})</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* EARNINGS */}
                {tab === 'earnings' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 divide-x divide-zinc-100 dark:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                      <div className="pr-3">
                        <div className="text-[10px] text-zinc-500">Completed</div>
                        <div className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
                          {computedCompletedCount}
                        </div>
                      </div>
                      <div className="pl-3">
                        <div className="text-[10px] text-zinc-500">Earned</div>
                        <div className="font-mono tabular-nums text-lg font-bold text-[#00B53F]">
                          {formatUGX(computedTotalEarned)}
                        </div>
                      </div>
                    </div>

                    {completedJobs.length === 0 ? (
                      <div className="py-8 text-center space-y-1">
                        <Clock className="w-6 h-6 text-zinc-400 mx-auto" />
                        <p className="text-xs font-medium text-zinc-500">No completed drops yet</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-zinc-100 dark:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                        {completedJobs.map((order) => (
                          <div
                            key={order.id}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-zinc-950 dark:text-white truncate">
                                {order.listingTitle}
                              </div>
                              <div className="text-[10px] text-zinc-500 truncate">
                                {order.pickupArea} → {order.dropoffArea}
                              </div>
                            </div>
                            <span className="font-mono tabular-nums font-bold text-[#00B53F] shrink-0">
                              +{formatUGX(order.deliveryFee)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
      )}
    </div>
  );
};
