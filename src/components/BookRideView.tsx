import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Car,
  Truck,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Radio,
  XCircle,
  CheckCircle2,
  Lock,
} from 'lucide-react';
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
import {
  RideRequest,
  RiderBeacon,
  RiderVehicleType,
  UserProfilePrefs,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { formatUGX } from '../utils/format';
import {
  KAMPALA_AREAS,
  calculateRideFare,
  formatRideStatusLabel,
  resolveKampalaAreaCoords,
} from '../utils/kampalaDelivery';
import { detectGpsLocation, haversineKm } from '../utils/locationDetect';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';
import { DeliveryMap, RouteMetrics } from './DeliveryMap';

interface BookRideViewProps {
  userUid: string | null;
  userEmail: string | null;
  profilePrefs: UserProfilePrefs;
  initialLat?: number;
  initialLng?: number;
  initialCity?: string;
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenRiderJobs: () => void;
  onShowToast: (msg: string) => void;
}

const VEHICLE_TYPES: Array<{
  type: RiderVehicleType;
  label: string;
  eta: string;
}> = [
  { type: 'Boda Boda', label: 'Boda Bike', eta: '2-5 min' },
  { type: 'Car', label: 'Car / Cab', eta: '4-8 min' },
  { type: 'Van', label: 'Van / Mover', eta: '6-12 min' },
  { type: 'Bicycle', label: 'Bicycle', eta: '5-10 min' },
];

function nearestAreaLabel(lat: number, lng: number): string | null {
  let best: { name: string; d: number } | null = null;
  for (const area of KAMPALA_AREAS) {
    const d = haversineKm(lat, lng, area.lat, area.lng);
    if (!best || d < best.d) best = { name: area.name, d };
  }
  return best && best.d <= 6 ? best.name : null;
}

export const BookRideView: React.FC<BookRideViewProps> = ({
  userUid,
  userEmail,
  profilePrefs,
  initialLat,
  initialLng,
  initialCity,
  onBack,
  onOpenAuth,
  onOpenRiderJobs,
  onShowToast,
}) => {
  const defaultPickupArea = initialCity || profilePrefs.district || 'Kampala Central';
  const defaultPickupCoords =
    typeof initialLat === 'number' && typeof initialLng === 'number'
      ? { lat: initialLat, lng: initialLng }
      : resolveKampalaAreaCoords(defaultPickupArea);
  const defaultDropoffArea =
    defaultPickupArea === 'Ntinda' ? 'Kampala Central' : 'Ntinda';
  const defaultDropoffCoords = resolveKampalaAreaCoords(defaultDropoffArea);

  const [liveBeacons, setLiveBeacons] = useState<RiderBeacon[]>([]);
  const [myRides, setMyRides] = useState<RideRequest[]>([]);
  const [pickTarget, setPickTarget] = useState<'pickup' | 'dropoff'>('pickup');
  const [pickupArea, setPickupArea] = useState(defaultPickupArea);
  const [pickupCoords, setPickupCoords] = useState(defaultPickupCoords);
  const [dropoffArea, setDropoffArea] = useState(defaultDropoffArea);
  const [dropoffCoords, setDropoffCoords] = useState(defaultDropoffCoords);
  const [vehicleType, setVehicleType] = useState<RiderVehicleType>('Boda Boda');
  const [passengerName, setPassengerName] = useState(
    profilePrefs.displayName || (userEmail ? userEmail.split('@')[0] : '')
  );
  const [passengerPhone, setPassengerPhone] = useState(profilePrefs.phone || '');
  const [note, setNote] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [recenterSignal, setRecenterSignal] = useState(0);

  // Real-time stream of ALL online bikes & drivers on the map
  useEffect(() => {
    const q = query(
      collection(db, 'rider_beacons'),
      where('isOnline', '==', true),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: RiderBeacon[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            riderId: String(data.riderId || d.id),
            name: String(data.name || 'Ozara Rider'),
            vehicleType: (data.vehicleType as RiderVehicleType) || 'Boda Boda',
            plateNumber:
              typeof data.plateNumber === 'string' ? data.plateNumber : undefined,
            lat: Number(data.lat) || 0.3136,
            lng: Number(data.lng) || 32.5811,
            isOnline: Boolean(data.isOnline),
            updatedAt: Number(data.updatedAt) || Date.now(),
          };
        });
        setLiveBeacons(list);
      },
      () => {}
    );
    return () => unsub();
  }, []);

  // Real-time subscription to user's pickup ride bookings
  useEffect(() => {
    if (!userUid) {
      setMyRides([]);
      return;
    }
    const q = query(
      collection(db, 'rides'),
      where('passengerId', '==', userUid),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: RideRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RideRequest, 'id'>),
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setMyRides(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'rides');
      }
    );
    return () => unsub();
  }, [userUid]);

  const activeRide = useMemo(
    () =>
      myRides.find(
        (r) =>
          r.status === 'searching' ||
          r.status === 'accepted' ||
          r.status === 'arrived' ||
          r.status === 'in_progress'
      ) || null,
    [myRides]
  );

  const matchingOnlineCount = useMemo(
    () => liveBeacons.filter((b) => b.vehicleType === vehicleType).length,
    [liveBeacons, vehicleType]
  );

  const fareCalc = useMemo(
    () =>
      calculateRideFare(
        vehicleType,
        pickupCoords.lat,
        pickupCoords.lng,
        dropoffCoords.lat,
        dropoffCoords.lng
      ),
    [vehicleType, pickupCoords, dropoffCoords]
  );

  const handleMapClickPick = (coords: { lat: number; lng: number }) => {
    if (activeRide) return;
    const area = nearestAreaLabel(coords.lat, coords.lng);
    if (pickTarget === 'pickup') {
      setPickupCoords(coords);
      if (area) setPickupArea(area);
      setPickTarget('dropoff');
    } else {
      setDropoffCoords(coords);
      if (area) setDropoffArea(area);
    }
  };

  const handleUseMyGps = async () => {
    setIsLocating(true);
    setError('');
    try {
      const loc = await detectGpsLocation();
      const coords = {
        lat: Number(loc.lat.toFixed(6)),
        lng: Number(loc.lng.toFixed(6)),
      };
      setPickupCoords(coords);
      setPickupArea(nearestAreaLabel(coords.lat, coords.lng) || loc.city || pickupArea);
      setRecenterSignal((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to detect GPS location.');
    } finally {
      setIsLocating(false);
    }
  };

  const handleRequestPickup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!auth.currentUser) {
      onOpenAuth();
      return;
    }

    const cleanName = passengerName.trim() || auth.currentUser.displayName || 'Ozara Rider';
    const cleanPhone = normalizePhoneInput(passengerPhone);
    const phoneErr = validatePhoneNumber(cleanPhone, true);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    if (!pickupArea.trim() || !dropoffArea.trim()) {
      setError('Please enter both pickup and destination areas.');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = Date.now();
      const rideId = `ride_${now}_${Math.random().toString(36).slice(2, 7)}`;
      const payload: Record<string, unknown> = {
        passengerId: auth.currentUser.uid,
        passengerName: cleanName.slice(0, 100),
        passengerPhone: cleanPhone.slice(0, 40),
        vehicleType,
        pickupArea: pickupArea.trim().slice(0, 120),
        pickupLat: pickupCoords.lat,
        pickupLng: pickupCoords.lng,
        dropoffArea: dropoffArea.trim().slice(0, 120),
        dropoffLat: dropoffCoords.lat,
        dropoffLng: dropoffCoords.lng,
        fareUgx: fareCalc.fareUgx,
        distanceKm: routeMetrics?.distanceKm ?? fareCalc.distanceKm,
        status: 'searching',
        createdAt: now,
        updatedAt: now,
      };
      if (note.trim()) {
        payload.note = note.trim().slice(0, 300);
      }

      await setDoc(doc(db, 'rides', rideId), payload);
      onShowToast('Pickup request sent to nearby drivers!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'rides');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelRide = async (ride: RideRequest) => {
    try {
      await updateDoc(doc(db, 'rides', ride.id), {
        status: 'cancelled',
        updatedAt: Date.now(),
      });
      onShowToast('Pickup request cancelled');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rides/${ride.id}`);
    }
  };

  const mapPickupLat = activeRide ? activeRide.pickupLat : pickupCoords.lat;
  const mapPickupLng = activeRide ? activeRide.pickupLng : pickupCoords.lng;
  const mapDropoffLat = activeRide ? activeRide.dropoffLat : dropoffCoords.lat;
  const mapDropoffLng = activeRide ? activeRide.dropoffLng : dropoffCoords.lng;

  return (
    <div className="fixed inset-0 w-screen h-dvh bg-zinc-100 dark:bg-zinc-950 overflow-hidden z-40">
      {/* FULL-SCREEN LIVE GPS MAP WITH STREAMING BIKES & DRIVERS */}
      <DeliveryMap
        pickupLat={mapPickupLat}
        pickupLng={mapPickupLng}
        pickupLabel={activeRide ? activeRide.pickupArea : pickupArea}
        dropoffLat={mapDropoffLat}
        dropoffLng={mapDropoffLng}
        dropoffLabel={activeRide ? activeRide.dropoffArea : dropoffArea}
        riderLat={activeRide?.driverLat}
        riderLng={activeRide?.driverLng}
        riderLabel={activeRide?.driverName || 'Your Driver'}
        trackingCollection={activeRide ? 'rides' : undefined}
        trackingDocId={activeRide ? activeRide.id : null}
        liveBeacons={liveBeacons}
        onPickLocation={activeRide ? undefined : handleMapClickPick}
        onDragPickupLocation={
          activeRide
            ? undefined
            : (coords) => {
                setPickupCoords(coords);
                const area = nearestAreaLabel(coords.lat, coords.lng);
                if (area) setPickupArea(area);
              }
        }
        onDragDropoffLocation={
          activeRide
            ? undefined
            : (coords) => {
                setDropoffCoords(coords);
                const area = nearestAreaLabel(coords.lat, coords.lng);
                if (area) setDropoffArea(area);
              }
        }
        onRouteCalculated={setRouteMetrics}
        recenterSignal={recenterSignal}
        enable3DToggle={true}
        controlsTopClassName="top-16"
        heightClassName="h-full w-full"
        rounded={false}
        borderless={true}
      />

      {/* TOP FLOATING HEADER BAR */}
      <div className="fixed top-3 left-3 right-3 z-[500] flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-700 shadow-lg flex items-center justify-center text-zinc-900 dark:text-white cursor-pointer shrink-0"
            aria-label="Back to marketplace"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="h-10 px-3.5 rounded-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-700 shadow-lg flex items-center gap-2 text-xs font-bold text-zinc-950 dark:text-white">
            <Radio className="w-3.5 h-3.5 text-[#00B53F] animate-pulse shrink-0" />
            <span className="truncate">
              {liveBeacons.length} Live GPS {liveBeacons.length === 1 ? 'Bike/Driver' : 'Bikes & Drivers'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRiderJobs}
          className="pointer-events-auto h-10 px-3.5 rounded-full bg-zinc-950/90 dark:bg-white/95 text-white dark:text-zinc-950 shadow-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Bike className="w-3.5 h-3.5 text-[#00B53F]" />
          <span>Driver Mode</span>
        </button>
      </div>

      {/* RIGHT FLOATING GPS BUTTON */}
      <div className="fixed right-3 top-28 z-[500]">
        <button
          type="button"
          onClick={handleUseMyGps}
          disabled={isLocating}
          title="Set pickup to my current GPS"
          className="w-10 h-10 rounded-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-700 shadow-lg flex items-center justify-center text-[#00B53F] cursor-pointer"
        >
          <LocateFixed className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* RIDE ORDERING OR ACTIVE RIDE TRACKING SHEET */}
      <aside className="fixed z-[500] bg-white/96 dark:bg-zinc-900/96 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-800 shadow-2xl bottom-0 left-0 right-0 rounded-t-3xl md:rounded-2xl md:bottom-4 md:left-4 md:right-auto md:w-[395px] md:top-16 flex flex-col max-h-[62dvh] md:max-h-none overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h1 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white flex items-center gap-1.5">
              <Navigation className="w-4 h-4 text-[#00B53F]" />
              {activeRide ? 'Live Driver Pickup' : 'Order a Driver / Boda Pickup'}
            </h1>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {activeRide
                ? formatRideStatusLabel(activeRide.status)
                : 'Watch nearby bikes move live & tap map to set pins'}
            </p>
          </div>
          {routeMetrics && (
            <div className="text-right font-mono tabular-nums text-[11px] shrink-0">
              <div className="font-bold text-[#00B53F]">{routeMetrics.durationMin} min</div>
              <div className="text-zinc-500">{routeMetrics.distanceKm} km</div>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {activeRide ? (
            <div className="space-y-3.5">
              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#00B53F]">
                    {formatRideStatusLabel(activeRide.status)}
                  </div>
                  <div className="text-xs text-zinc-700 dark:text-zinc-300 mt-0.5">
                    {activeRide.vehicleType} • {activeRide.distanceKm} km
                  </div>
                </div>
                <div className="font-mono tabular-nums text-base font-bold text-[#00B53F]">
                  {formatUGX(activeRide.fareUgx)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-zinc-950 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    P
                  </span>
                  <span className="font-medium text-zinc-900 dark:text-white truncate">
                    {activeRide.pickupArea}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#00B53F] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    D
                  </span>
                  <span className="font-medium text-zinc-900 dark:text-white truncate">
                    {activeRide.dropoffArea}
                  </span>
                </div>
              </div>

              {activeRide.driverId ? (
                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#0F6FFF] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Assigned Driver
                    </div>
                    <div className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                      {activeRide.driverName}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {activeRide.vehicleType}
                      {activeRide.driverPlate ? ` • ${activeRide.driverPlate}` : ''}
                    </div>
                  </div>
                  {activeRide.driverPhone && (
                    <a
                      href={`tel:${activeRide.driverPhone.replace(/\s+/g, '')}`}
                      className="h-9 px-3.5 rounded-xl bg-[#00B53F] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call
                    </a>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-[#0F6FFF] dark:text-blue-300 flex items-center gap-2">
                  <Radio className="w-4 h-4 animate-pulse shrink-0" />
                  <span>Broadcasting pickup request to {liveBeacons.length} online bikes & drivers...</span>
                </div>
              )}

              {(activeRide.status === 'searching' ||
                activeRide.status === 'accepted' ||
                activeRide.status === 'arrived') && (
                <button
                  type="button"
                  onClick={() => handleCancelRide(activeRide)}
                  className="w-full h-10 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer transition"
                >
                  <XCircle className="w-4 h-4" />
                  Cancel Pickup Request
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleRequestPickup} className="space-y-3">
              {!userUid && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2">
                  <span className="text-xs text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    Sign in to request a pickup
                  </span>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-3 py-1 rounded-lg bg-[#00B53F] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {error && (
                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              {/* Map Tap Target Toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPickTarget('pickup')}
                  className={`h-8 rounded-lg text-xs font-bold transition cursor-pointer ${
                    pickTarget === 'pickup'
                      ? 'bg-zinc-950 text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  Tap Map: Pickup (P)
                </button>
                <button
                  type="button"
                  onClick={() => setPickTarget('dropoff')}
                  className={`h-8 rounded-lg text-xs font-bold transition cursor-pointer ${
                    pickTarget === 'dropoff'
                      ? 'bg-[#00B53F] text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  Tap Map: Drop-off (D)
                </button>
              </div>

              {/* Pickup & Destination Area Inputs */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-zinc-950 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    P
                  </span>
                  <select
                    value={pickupArea}
                    onChange={(e) => {
                      setPickupArea(e.target.value);
                      setPickupCoords(resolveKampalaAreaCoords(e.target.value));
                    }}
                    className="flex-1 h-9 px-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  >
                    {!KAMPALA_AREAS.some((a) => a.name === pickupArea) && (
                      <option value={pickupArea}>{pickupArea}</option>
                    )}
                    {KAMPALA_AREAS.map((area) => (
                      <option key={`p-${area.name}`} value={area.name}>
                        Pickup: {area.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#00B53F] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    D
                  </span>
                  <select
                    value={dropoffArea}
                    onChange={(e) => {
                      setDropoffArea(e.target.value);
                      setDropoffCoords(resolveKampalaAreaCoords(e.target.value));
                    }}
                    className="flex-1 h-9 px-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  >
                    {!KAMPALA_AREAS.some((a) => a.name === dropoffArea) && (
                      <option value={dropoffArea}>{dropoffArea}</option>
                    )}
                    {KAMPALA_AREAS.map((area) => (
                      <option key={`d-${area.name}`} value={area.name}>
                        Drop-off: {area.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Vehicle Type Selector */}
              <div className="grid grid-cols-2 gap-2">
                {VEHICLE_TYPES.map((item) => {
                  const selected = vehicleType === item.type;
                  const est = calculateRideFare(
                    item.type,
                    pickupCoords.lat,
                    pickupCoords.lng,
                    dropoffCoords.lat,
                    dropoffCoords.lng
                  );
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => setVehicleType(item.type)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        selected
                          ? 'border-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/35 ring-1 ring-[#00B53F]/40'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-1">
                          {item.type === 'Car' ? (
                            <Car className="w-3.5 h-3.5 text-[#0F6FFF]" />
                          ) : item.type === 'Van' ? (
                            <Truck className="w-3.5 h-3.5 text-[#0F6FFF]" />
                          ) : (
                            <Bike className="w-3.5 h-3.5 text-[#00B53F]" />
                          )}
                          {item.label}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-xs font-bold text-[#00B53F] mt-1">
                        {formatUGX(est.fareUgx)}
                      </div>
                      <div className="text-[10px] text-zinc-500">{item.eta}</div>
                    </button>
                  );
                })}
              </div>

              {/* Passenger Contact */}
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={passengerName}
                  onChange={(e) => setPassengerName(e.target.value)}
                  placeholder="Your Name *"
                  className="h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                />
                <input
                  type="tel"
                  value={passengerPhone}
                  onChange={(e) => setPassengerPhone(e.target.value)}
                  placeholder="Phone (+256...) *"
                  className="h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                />
              </div>

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                placeholder="Pickup landmark note (e.g. At Acacia Mall gate)"
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
              />

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm shadow-[#00B53F]/25 transition active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                <MapPin className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Requesting Driver...'
                    : `Order ${vehicleType} Pickup · ${formatUGX(fareCalc.fareUgx)}`}
                </span>
              </button>

              <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400">
                {matchingOnlineCount > 0
                  ? `${matchingOnlineCount} ${vehicleType}${matchingOnlineCount === 1 ? '' : 's'} currently streaming live GPS`
                  : `${liveBeacons.length} total drivers streaming live GPS nearby`}
              </p>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
};
