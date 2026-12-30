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
} from 'lucide-react';
import { DeliveryOrder, RiderProfile } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  limit,
  updateDoc,
  increment,
} from 'firebase/firestore';
import { formatUGX } from '../utils/format';
import { formatDeliveryStatusLabel, KAMPALA_CENTER } from '../utils/kampalaDelivery';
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
  const [tab, setTab] = useState<JobsTab>('available');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [gpsActive, setGpsActive] = useState(false);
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
          setRider({
            id: snap.id,
            userId: d.userId || userUid,
            fullName: d.fullName || 'Rider',
            phoneNumber: d.phoneNumber || '',
            vehicleType: d.vehicleType || 'Boda Boda',
            plateNumber: d.plateNumber || '',
            isAvailable: Boolean(d.isAvailable),
            currentLat: typeof d.currentLat === 'number' ? d.currentLat : undefined,
            currentLng: typeof d.currentLng === 'number' ? d.currentLng : undefined,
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

  // Subscribe to waiting jobs and rider's assigned orders once registered
  useEffect(() => {
    if (!userUid || !rider) {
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
  }, [userUid, Boolean(rider)]);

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

  // Auto-switch to active tab when rider has an active job on load
  const autoSwitchedRef = useRef(false);
  useEffect(() => {
    if (!autoSwitchedRef.current && activeOrder) {
      autoSwitchedRef.current = true;
      setTab('active');
    }
  }, [activeOrder?.id]);

  // Clear stale route metrics when switching focused job
  useEffect(() => {
    setRouteMetrics(null);
  }, [tab, selectedWaitingOrder?.id, activeOrder?.id]);

  const computedTotalEarned = useMemo(() => {
    const fromOrders = completedJobs.reduce((sum, o) => sum + (o.deliveryFee || 0), 0);
    return Math.max(rider?.totalEarned || 0, fromOrders);
  }, [completedJobs, rider?.totalEarned]);

  const computedCompletedCount = useMemo(
    () => Math.max(rider?.completedDeliveries || 0, completedJobs.length),
    [completedJobs.length, rider?.completedDeliveries]
  );

  const pushRiderCoords = async (orderId: string | null, lat: number, lng: number) => {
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
      if (userUid) {
        await updateDoc(doc(db, 'riders', userUid), {
          currentLat: lat,
          currentLng: lng,
          updatedAt: now,
        });
      }
      setLastGpsSyncedAt(now);
    } catch {
      // non-blocking during transient GPS updates
    }
  };

  // Live GPS broadcast watcher (writes to active order & rider profile every 4 seconds)
  useEffect(() => {
    if (!gpsActive || !userUid) {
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
        if (now - lastGpsWriteRef.current < 4000) return;
        lastGpsWriteRef.current = now;
        pushRiderCoords(activeOrder?.id || null, pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setGpsError(err.message || 'Location permission denied.');
        setGpsActive(false);
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [gpsActive, activeOrder?.id, userUid]);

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
        (pos) => pushRiderCoords(order.id, pos.coords.latitude, pos.coords.longitude),
        () => {}
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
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
        if (activeOrder) {
          await pushRiderCoords(activeOrder.id, lat, lng);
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
    const next = !rider.isAvailable;
    try {
      await updateDoc(doc(db, 'riders', userUid), {
        isAvailable: next,
        updatedAt: Date.now(),
      });
      onShowToast(next ? 'You are Online' : 'You are Offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `riders/${userUid}`);
    }
  };

  // Build map markers & active route based on current view
  const jobMarkers = useMemo<MapJobMarker[]>(() => {
    if (tab === 'active' && activeOrder) return [];
    return waitingOrders.map((o) => ({
      id: o.id,
      pickupLat: o.pickupLat,
      pickupLng: o.pickupLng,
      pickupLabel: o.pickupArea,
      dropoffLat: o.dropoffLat,
      dropoffLng: o.dropoffLng,
      dropoffLabel: o.dropoffArea,
      title: o.listingTitle,
      feeUgx: o.deliveryFee,
    }));
  }, [tab, activeOrder, waitingOrders]);

  const focusedOrder = tab === 'active' && activeOrder ? activeOrder : selectedWaitingOrder;

  const liveRiderLat =
    tab === 'active' && activeOrder?.riderLat != null
      ? activeOrder.riderLat
      : myCoords?.lat ?? rider?.currentLat ?? KAMPALA_CENTER.lat;
  const liveRiderLng =
    tab === 'active' && activeOrder?.riderLng != null
      ? activeOrder.riderLng
      : myCoords?.lng ?? rider?.currentLng ?? KAMPALA_CENTER.lng;

  return (
    <div className="fixed inset-0 w-screen h-dvh bg-zinc-100 dark:bg-zinc-950 overflow-hidden z-40">
      {/* FULL-PAGE OPENSTREETMAP CANVAS */}
      <DeliveryMap
        pickupLat={focusedOrder?.pickupLat}
        pickupLng={focusedOrder?.pickupLng}
        pickupLabel={focusedOrder?.pickupArea}
        dropoffLat={focusedOrder?.dropoffLat}
        dropoffLng={focusedOrder?.dropoffLng}
        dropoffLabel={focusedOrder?.dropoffArea}
        riderLat={liveRiderLat}
        riderLng={liveRiderLng}
        riderLabel={rider?.fullName || 'You'}
        trackingCollection={tab === 'active' && activeOrder ? 'orders' : undefined}
        trackingDocId={tab === 'active' && activeOrder ? activeOrder.id : null}
        enable3DToggle={true}
        controlsTopClassName="top-16"
        jobMarkers={jobMarkers}
        selectedJobId={focusedOrder?.id || null}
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

          {rider && (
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
      {rider && (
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
                {userUid ? 'Register to Take Jobs' : 'Ozara Live Rider Map'}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Live Kampala map · Earn UGX 5,000+ per drop
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={userUid ? onOpenSignup : onOpenAuth}
            className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            {userUid ? 'Register Your Vehicle' : 'Sign in to Start Riding'}
          </button>
        </div>
      )}

      {/* REGISTERED RIDER FLOATING DRAWER (Desktop Left Panel / Mobile Bottom Sheet) */}
      {rider && (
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
                    ? `${waitingOrders.length} Waiting`
                    : tab === 'active'
                    ? activeOrder
                      ? formatDeliveryStatusLabel(activeOrder.deliveryStatus)
                      : 'Active Drop'
                    : `${computedCompletedCount} Completed`}
                </span>
              </div>
              {routeMetrics && focusedOrder && (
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
                    { id: 'available', label: 'Jobs', count: waitingOrders.length },
                    { id: 'active', label: 'Active', count: activeJobs.length },
                    { id: 'earnings', label: 'Earnings', count: completedJobs.length },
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

                    {waitingOrders.length === 0 ? (
                      <div className="py-10 px-4 text-center space-y-1.5">
                        <Package className="w-7 h-7 text-zinc-400 mx-auto" />
                        <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                          Watching Kampala for orders
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Waiting delivery jobs will pin straight onto the map in real time.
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

                {/* ACTIVE DELIVERY */}
                {tab === 'active' && (
                  <>
                    {!activeOrder ? (
                      <div className="py-10 px-4 text-center space-y-2.5">
                        <Navigation className="w-7 h-7 text-zinc-400 mx-auto" />
                        <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                          No active drop right now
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
