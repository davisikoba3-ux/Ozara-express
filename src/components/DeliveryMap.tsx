import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Box, Layers, Radio, Loader2 } from 'lucide-react';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { formatUGX } from '../utils/format';
import {
  loadOSMBuildings,
  OSMBUILDINGS_DATA_URL,
  OSMBuildingsInstance,
} from '../utils/osmBuildings';
import { RiderBeacon } from '../types';

export interface MapJobMarker {
  id: string;
  pickupLat: number;
  pickupLng: number;
  pickupLabel: string;
  dropoffLat: number;
  dropoffLng: number;
  dropoffLabel: string;
  title: string;
  feeUgx: number;
}

export interface RouteMetrics {
  distanceKm: number;
  durationMin: number;
  isRoadRoute: boolean;
}

export interface TrackingCoords {
  lat: number;
  lng: number;
  updatedAt?: number;
  riderName?: string;
}

interface DeliveryMapProps {
  pickupLat?: number;
  pickupLng?: number;
  pickupLabel?: string;
  dropoffLat?: number;
  dropoffLng?: number;
  dropoffLabel?: string;
  riderLat?: number;
  riderLng?: number;
  riderLabel?: string;
  /** Optional Firestore document to subscribe to for real-time rider tracking */
  trackingCollection?: 'orders' | 'riders' | 'rides';
  trackingDocId?: string | null;
  onLiveCoordsUpdate?: (coords: TrackingCoords) => void;
  /** Live streaming GPS beacons of all online bikes & drivers */
  liveBeacons?: RiderBeacon[];
  /** Optional 2D / 3D toggle button (default true) */
  enable3DToggle?: boolean;
  /** Optional CSS top offset for top-right controls (e.g. below a floating header bar) */
  controlsTopClassName?: string;
  /** Optional built-in Rider GPS Broadcast button (for riders & testing) */
  showBroadcastToggle?: boolean;
  broadcastTarget?: { collection: 'orders' | 'riders'; id: string };
  isBroadcasting?: boolean;
  onToggleBroadcast?: () => void;
  broadcastLastUpdated?: number | null;
  jobMarkers?: MapJobMarker[];
  selectedJobId?: string | null;
  onSelectJob?: (id: string) => void;
  onRouteCalculated?: (metrics: RouteMetrics) => void;
  recenterSignal?: number;
  fitAllSignal?: number;
  /** Optional interactive single-pin drop/drag mode for Buyer Requests & delivery address selection */
  pinLat?: number;
  pinLng?: number;
  pinLabel?: string;
  onPickLocation?: (coords: { lat: number; lng: number }) => void;
  onDragPickupLocation?: (coords: { lat: number; lng: number }) => void;
  onDragDropoffLocation?: (coords: { lat: number; lng: number }) => void;
  heightClassName?: string;
  rounded?: boolean;
  borderless?: boolean;
}

const DEFAULT_KAMPALA: [number, number] = [0.3163, 32.5822];
const MIN_3D_ZOOM = 16;
const GPS_WRITE_INTERVAL_MS = 4000;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const pickupIcon = L.divIcon({
  className: 'ozara-map-pin',
  html: `<div style="width:30px;height:30px;border-radius:9999px;background:#18181b;color:#fff;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;font-family:'Plus Jakarta Sans',sans-serif;">P</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const dropoffIcon = L.divIcon({
  className: 'ozara-map-pin',
  html: `<div style="width:30px;height:30px;border-radius:9999px;background:#00B53F;color:#fff;border:2.5px solid #fff;box-shadow:0 3px 12px rgba(0,181,63,0.5);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;font-family:'Plus Jakarta Sans',sans-serif;">D</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

/**
 * Custom motorcycle / boda-boda rider marker with live pulse halo.
 */
function createMotorcycleRiderIcon(headingDeg = 0): L.DivIcon {
  const safeAngle = Number.isFinite(headingDeg) ? headingDeg : 0;
  return L.divIcon({
    className: 'ozara-map-pin ozara-rider-marker',
    html: `<div style="position:relative;width:46px;height:46px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;inset:2px;border-radius:9999px;background:rgba(37,99,235,0.26);animation:sellPulseRing 2s ease-out infinite;"></span>
      <div style="position:relative;width:34px;height:34px;border-radius:9999px;background:#2563eb;color:#fff;border:2.5px solid #fff;box-shadow:0 4px 14px rgba(37,99,235,0.58);display:flex;align-items:center;justify-content:center;transform:rotate(${safeAngle}deg);transition:transform 350ms ease-out;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="5.5" cy="17.5" r="3"></circle>
          <circle cx="18.5" cy="17.5" r="3"></circle>
          <path d="M15 6h2l2.5 6"></path>
          <path d="M12 17.5l2.5-5.5-3.5-2.5H7.5"></path>
          <path d="M5.5 17.5L8 12h4.5"></path>
          <circle cx="13.5" cy="6.5" r="1.5" fill="currentColor" stroke="none"></circle>
        </svg>
      </div>
    </div>`,
    iconSize: [46, 46],
    iconAnchor: [23, 23],
  });
}

function escapeMarkerText(raw: string): string {
  return String(raw || 'Rider')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createLiveBeaconIcon(
  vehicleType: RiderBeacon['vehicleType'],
  riderName?: string
): L.DivIcon {
  const isCarOrVan = vehicleType === 'Car' || vehicleType === 'Van';
  const bgColor = isCarOrVan ? '#0F6FFF' : '#00B53F';
  const iconSvg = isCarOrVan
    ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`
    : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3"/><circle cx="18.5" cy="17.5" r="3"/><path d="M15 6h2l2.5 6"/><path d="M12 17.5l2.5-5.5-3.5-2.5H7.5"/><path d="M5.5 17.5L8 12h4.5"/></svg>`;
  const cleanName = escapeMarkerText((riderName || 'Rider').trim().slice(0, 22));
  return L.divIcon({
    className: 'ozara-map-pin ozara-rider-marker',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-18px);pointer-events:auto;">
      <div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;inset:0;border-radius:9999px;background:${isCarOrVan ? 'rgba(15,111,255,0.24)' : 'rgba(0,181,63,0.26)'};animation:sellPulseRing 2.1s ease-out infinite;"></span>
        <div style="position:relative;width:30px;height:30px;border-radius:9999px;background:${bgColor};color:#fff;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.38);display:flex;align-items:center;justify-content:center;">${iconSvg}</div>
      </div>
      <div style="margin-top:2px;white-space:nowrap;padding:1.5px 7px;border-radius:9999px;background:rgba(15,23,42,0.92);color:#fff;border:1.5px solid rgba(255,255,255,0.92);box-shadow:0 2px 6px rgba(0,0,0,0.28);font-size:10px;font-weight:700;letter-spacing:-0.01em;line-height:1.25;">${cleanName}</div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createJobPriceIcon(feeUgx: number, isSelected: boolean) {
  const bg = isSelected ? '#00B53F' : '#18181b';
  const scale = isSelected ? 'transform:scale(1.08);' : '';
  const shadow = isSelected
    ? '0 4px 16px rgba(0,181,63,0.55)'
    : '0 3px 10px rgba(0,0,0,0.35)';
  return L.divIcon({
    className: 'ozara-map-pin',
    html: `<div style="white-space:nowrap;padding:4px 9px;border-radius:9999px;background:${bg};color:#fff;border:2px solid #fff;box-shadow:${shadow};font-size:11px;font-weight:700;font-family:'JetBrains Mono',monospace;letter-spacing:-0.02em;${scale}">${formatUGX(feeUgx)}</div>`,
    iconSize: [86, 28],
    iconAnchor: [43, 14],
  });
}

function computeBearingDeg(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): number {
  const dLat = toLat - fromLat;
  const dLng = toLng - fromLng;
  if (Math.abs(dLat) < 0.00001 && Math.abs(dLng) < 0.00001) return 0;
  // Subtle tilt for side-profile motorcycle icon (-25 to +25 deg)
  const raw = Math.atan2(dLat, dLng) * (180 / Math.PI);
  return Math.max(-25, Math.min(25, -raw * 0.35));
}

function formatUpdatedTime(ts?: number | null): string {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Manages Leaflet viewport resize and route fitting WITHOUT resetting zoom on live rider ticks.
 */
const MapViewportController: React.FC<{
  routeFocusPoints: [number, number][];
  riderCoords?: [number, number];
  recenterSignal?: number;
  fitAllSignal?: number;
  allJobPoints: [number, number][];
  is3D: boolean;
}> = ({ routeFocusPoints, riderCoords, recenterSignal, fitAllSignal, allJobPoints, is3D }) => {
  const map = useMap();

  useEffect(() => {
    const id = setTimeout(() => {
      map.invalidateSize();
    }, 150);
    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(id);
      window.removeEventListener('resize', handleResize);
    };
  }, [map]);

  // Only refit bounds when pickup/dropoff or job list changes (never on live rider GPS ticks)
  const routeKey = useMemo(
    () => routeFocusPoints.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join('|'),
    [routeFocusPoints]
  );

  useEffect(() => {
    if (routeFocusPoints.length === 0) return;
    if (routeFocusPoints.length === 1) {
      const minZoom = is3D ? Math.max(MIN_3D_ZOOM, map.getZoom()) : 14;
      map.flyTo(routeFocusPoints[0], minZoom, { duration: 0.7 });
      return;
    }
    const bounds = L.latLngBounds(routeFocusPoints);
    map.fitBounds(bounds, {
      paddingTopLeft: [48, 84],
      paddingBottomRight: [48, 84],
      maxZoom: is3D ? 17 : 15,
      animate: true,
    });
  }, [map, routeKey]);

  // Explicit "Locate Me" trigger
  useEffect(() => {
    if (!recenterSignal || !riderCoords) return;
    const targetZoom = is3D ? Math.max(MIN_3D_ZOOM, map.getZoom()) : 15;
    map.flyTo(riderCoords, targetZoom, { duration: 0.75 });
  }, [map, recenterSignal]);

  // Explicit "Fit All Jobs" trigger
  useEffect(() => {
    if (!fitAllSignal) return;
    const targets = allJobPoints.length > 0 ? allJobPoints : routeFocusPoints;
    if (targets.length === 0) {
      map.flyTo(DEFAULT_KAMPALA, is3D ? MIN_3D_ZOOM : 13, { duration: 0.7 });
      return;
    }
    if (targets.length === 1) {
      map.flyTo(targets[0], is3D ? MIN_3D_ZOOM : 14, { duration: 0.7 });
      return;
    }
    const bounds = L.latLngBounds(targets);
    map.fitBounds(bounds, {
      paddingTopLeft: [48, 84],
      paddingBottomRight: [48, 84],
      maxZoom: is3D ? 17 : 14,
      animate: true,
    });
  }, [map, fitAllSignal]);

  return null;
};

const PinPickerController: React.FC<{
  pinLat?: number;
  pinLng?: number;
  onPickLocation?: (coords: { lat: number; lng: number }) => void;
}> = ({ pinLat, pinLng, onPickLocation }) => {
  const map = useMap();
  const lastCoordsRef = useRef<string>('');

  useMapEvents({
    click(e) {
      if (!onPickLocation) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      lastCoordsRef.current = `${lat},${lng}`;
      onPickLocation({ lat, lng });
    },
  });

  useEffect(() => {
    if (typeof pinLat !== 'number' || typeof pinLng !== 'number') return;
    const key = `${pinLat},${pinLng}`;
    if (key === lastCoordsRef.current) return;
    lastCoordsRef.current = key;
    map.panTo([pinLat, pinLng], { animate: true });
  }, [map, pinLat, pinLng]);

  return null;
};

/**
 * Manages the OSMBuildings 3D layer inside a ref and enforces >= zoom 16 when 3D mode is active.
 */
const OsmBuildingsController: React.FC<{
  enabled: boolean;
  focusCoords?: [number, number];
  onLoadingChange: (loading: boolean) => void;
  onError: (msg: string) => void;
}> = ({ enabled, focusCoords, onLoadingChange, onError }) => {
  const map = useMap();
  const osmbRef = useRef<OSMBuildingsInstance | null>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;

    if (!enabled) {
      if (osmbRef.current && map.hasLayer(osmbRef.current)) {
        map.removeLayer(osmbRef.current);
      }
      onLoadingChange(false);
      onError('');
      return;
    }

    // Automatically zoom to at least level 16 so 3D buildings render
    if (map.getZoom() < MIN_3D_ZOOM) {
      const target = focusCoords || [map.getCenter().lat, map.getCenter().lng];
      map.setView(target, MIN_3D_ZOOM, { animate: true });
    }

    const activateLayer = async () => {
      try {
        onError('');
        if (!osmbRef.current) {
          onLoadingChange(true);
          const OSMBuildings = await loadOSMBuildings();
          if (cancelledRef.current) return;

          const instance = new OSMBuildings(map).load(OSMBUILDINGS_DATA_URL);
          instance.style?.({
            wallColor: 'rgba(212, 212, 216, 0.92)',
            roofColor: 'rgba(244, 244, 245, 0.96)',
            strokeColor: 'rgba(113, 113, 122, 0.55)',
          });
          osmbRef.current = instance;
        }

        if (osmbRef.current && !map.hasLayer(osmbRef.current)) {
          map.addLayer(osmbRef.current);
        }
      } catch {
        if (!cancelledRef.current) {
          onError('3D buildings unavailable right now');
        }
      } finally {
        if (!cancelledRef.current) {
          onLoadingChange(false);
        }
      }
    };

    activateLayer();

    return () => {
      cancelledRef.current = true;
    };
  }, [enabled, map]);

  // Clean up layer on unmount
  useEffect(() => {
    return () => {
      if (osmbRef.current && map.hasLayer(osmbRef.current)) {
        map.removeLayer(osmbRef.current);
      }
    };
  }, [map]);

  return null;
};

/**
 * Imperatively animates the custom motorcycle marker across coordinate updates
 * and keeps a dashed L.polyline drawn from the rider's current position to the destination
 * WITHOUT touching the user's current zoom or pan level.
 */
const LiveRiderTrackingLayer: React.FC<{
  riderLat?: number;
  riderLng?: number;
  riderLabel?: string;
  riderUpdatedAt?: number;
  dropoffLat?: number;
  dropoffLng?: number;
}> = ({ riderLat, riderLng, riderLabel, riderUpdatedAt, dropoffLat, dropoffLng }) => {
  const map = useMap();
  const markerRef = useRef<L.Marker | null>(null);
  const dashedLineRef = useRef<L.Polyline | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

  const hasRider = typeof riderLat === 'number' && typeof riderLng === 'number';
  const hasDropoff = typeof dropoffLat === 'number' && typeof dropoffLng === 'number';

  // Smoothly move motorcycle marker whenever rider coords update (never resets map zoom)
  useEffect(() => {
    if (!hasRider) {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      lastCoordsRef.current = null;
      return;
    }

    const safeName = escapeHtml(riderLabel || 'Ozara Rider');
    const timeLabel = riderUpdatedAt ? ` · ${escapeHtml(formatUpdatedTime(riderUpdatedAt))}` : '';
    const popupHtml = `<div style="font-size:12px;font-weight:700;color:#09090b;">${safeName}</div><div style="font-size:11px;color:#00B53F;font-weight:600;">Live GPS${timeLabel}</div>`;

    if (!markerRef.current) {
      const initialIcon = createMotorcycleRiderIcon(0);
      const marker = L.marker([riderLat!, riderLng!], {
        icon: initialIcon,
        zIndexOffset: 1000,
      }).addTo(map);
      marker.bindPopup(popupHtml);
      markerRef.current = marker;
      lastCoordsRef.current = { lat: riderLat!, lng: riderLng! };
      return;
    }

    markerRef.current.setPopupContent(popupHtml);

    const startLatLng = markerRef.current.getLatLng();
    const startLat = startLatLng.lat;
    const startLng = startLatLng.lng;
    const endLat = riderLat!;
    const endLng = riderLng!;

    const moved =
      Math.abs(endLat - startLat) > 0.000005 || Math.abs(endLng - startLng) > 0.000005;

    if (!moved) {
      return;
    }

    const bearing = computeBearingDeg(startLat, startLng, endLat, endLng);
    markerRef.current.setIcon(createMotorcycleRiderIcon(bearing));

    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
    }

    const durationMs = 1100;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out for natural glide
      const eased = 1 - Math.pow(1 - t, 3);
      const curLat = startLat + (endLat - startLat) * eased;
      const curLng = startLng + (endLng - startLng) * eased;

      markerRef.current?.setLatLng([curLat, curLng]);

      // Keep dashed route line pinned to the gliding motorcycle in sync
      if (dashedLineRef.current && hasDropoff) {
        dashedLineRef.current.setLatLngs([
          [curLat, curLng],
          [dropoffLat!, dropoffLng!],
        ]);
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        animFrameRef.current = null;
        lastCoordsRef.current = { lat: endLat, lng: endLng };
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  }, [map, hasRider, riderLat, riderLng, riderLabel, riderUpdatedAt, hasDropoff, dropoffLat, dropoffLng]);

  // Draw/update dashed L.polyline between rider's current coords and customer's destination
  useEffect(() => {
    if (!hasRider || !hasDropoff) {
      if (dashedLineRef.current) {
        map.removeLayer(dashedLineRef.current);
        dashedLineRef.current = null;
      }
      return;
    }

    const currentPos = markerRef.current?.getLatLng();
    const startPoint: [number, number] = currentPos
      ? [currentPos.lat, currentPos.lng]
      : [riderLat!, riderLng!];
    const endPoint: [number, number] = [dropoffLat!, dropoffLng!];

    if (!dashedLineRef.current) {
      dashedLineRef.current = L.polyline([startPoint, endPoint], {
        color: '#2563eb',
        weight: 3.5,
        opacity: 0.9,
        dashArray: '8, 8',
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);
    } else {
      dashedLineRef.current.setLatLngs([startPoint, endPoint]);
    }
  }, [map, hasRider, hasDropoff, riderLat, riderLng, dropoffLat, dropoffLng]);

  // Cleanup imperative layers on unmount
  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      if (dashedLineRef.current) {
        map.removeLayer(dashedLineRef.current);
        dashedLineRef.current = null;
      }
    };
  }, [map]);

  return null;
};

export const DeliveryMap: React.FC<DeliveryMapProps> = ({
  pickupLat,
  pickupLng,
  pickupLabel = 'Pickup',
  dropoffLat,
  dropoffLng,
  dropoffLabel = 'Drop-off',
  riderLat,
  riderLng,
  riderLabel,
  trackingCollection,
  trackingDocId,
  onLiveCoordsUpdate,
  liveBeacons = [],
  enable3DToggle = true,
  controlsTopClassName = 'top-3',
  showBroadcastToggle = false,
  broadcastTarget,
  isBroadcasting: controlledBroadcasting,
  onToggleBroadcast,
  broadcastLastUpdated: controlledLastUpdated,
  jobMarkers = [],
  selectedJobId,
  onSelectJob,
  onRouteCalculated,
  recenterSignal,
  fitAllSignal,
  pinLat,
  pinLng,
  pinLabel = 'Delivery Pin',
  onPickLocation,
  onDragPickupLocation,
  onDragDropoffLocation,
  heightClassName = 'h-64 sm:h-72',
  rounded = true,
  borderless = false,
}) => {
  const [is3D, setIs3D] = useState(false);
  const [is3DLoading, setIs3DLoading] = useState(false);
  const [threeDError, setThreeDError] = useState('');
  const [roadCoords, setRoadCoords] = useState<[number, number][] | null>(null);

  // Real-time Firestore tracking state (Customer View)
  const [liveTracked, setLiveTracked] = useState<TrackingCoords | null>(null);

  // Internal Rider GPS Broadcast state (used when broadcastTarget is provided without controlled handlers)
  const [internalBroadcasting, setInternalBroadcasting] = useState(false);
  const [internalLastUpdated, setInternalLastUpdated] = useState<number | null>(null);
  const [broadcastError, setBroadcastError] = useState('');
  const watchIdRef = useRef<number | null>(null);
  const lastWriteRef = useRef<number>(0);

  const isBroadcasting = controlledBroadcasting ?? internalBroadcasting;
  const broadcastLastUpdated = controlledLastUpdated ?? internalLastUpdated;

  // Subscribe to Firestore document (orders/{orderId} or riders/{riderId}) via onSnapshot
  useEffect(() => {
    if (!trackingCollection || !trackingDocId) {
      setLiveTracked(null);
      return;
    }

    const unsub = onSnapshot(
      doc(db, trackingCollection, trackingDocId),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Record<string, unknown>;
        const latVal =
          typeof data.riderLat === 'number'
            ? data.riderLat
            : typeof data.driverLat === 'number'
            ? data.driverLat
            : typeof data.currentLat === 'number'
            ? data.currentLat
            : typeof data.lat === 'number'
            ? data.lat
            : undefined;
        const lngVal =
          typeof data.riderLng === 'number'
            ? data.riderLng
            : typeof data.driverLng === 'number'
            ? data.driverLng
            : typeof data.currentLng === 'number'
            ? data.currentLng
            : typeof data.lng === 'number'
            ? data.lng
            : undefined;

        if (typeof latVal === 'number' && typeof lngVal === 'number') {
          const updatedAt =
            typeof data.riderUpdatedAt === 'number'
              ? data.riderUpdatedAt
              : typeof data.driverUpdatedAt === 'number'
              ? data.driverUpdatedAt
              : typeof data.updatedAt === 'number'
              ? data.updatedAt
              : undefined;
          const next: TrackingCoords = {
            lat: latVal,
            lng: lngVal,
            updatedAt,
            riderName:
              typeof data.riderName === 'string'
                ? data.riderName
                : typeof data.driverName === 'string'
                ? data.driverName
                : typeof data.fullName === 'string'
                ? data.fullName
                : undefined,
          };
          setLiveTracked(next);
          onLiveCoordsUpdate?.(next);
        }
      },
      () => {
        // Keep last known position if listener encounters a transient issue
      }
    );

    return () => unsub();
  }, [trackingCollection, trackingDocId]);

  // Self-managed GPS broadcast when broadcastTarget is supplied without external toggle handler
  const writeBroadcastCoords = useCallback(
    async (lat: number, lng: number) => {
      if (!broadcastTarget) return;
      const now = Date.now();
      try {
        if (broadcastTarget.collection === 'orders') {
          await updateDoc(doc(db, 'orders', broadcastTarget.id), {
            riderLat: lat,
            riderLng: lng,
            riderUpdatedAt: now,
            updatedAt: now,
          });
        } else {
          await updateDoc(doc(db, 'riders', broadcastTarget.id), {
            currentLat: lat,
            currentLng: lng,
            updatedAt: now,
          });
        }
        setInternalLastUpdated(now);
        setLiveTracked((prev) => ({
          lat,
          lng,
          updatedAt: now,
          riderName: prev?.riderName,
        }));
      } catch {
        setBroadcastError('Could not update Firestore location');
      }
    },
    [broadcastTarget?.collection, broadcastTarget?.id]
  );

  useEffect(() => {
    if (onToggleBroadcast || !internalBroadcasting || !broadcastTarget) {
      if (!onToggleBroadcast && watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!navigator.geolocation) {
      setBroadcastError('Geolocation is not supported in this browser');
      setInternalBroadcasting(false);
      return;
    }

    setBroadcastError('');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        const { latitude, longitude } = pos.coords;
        if (now - lastWriteRef.current < GPS_WRITE_INTERVAL_MS) return;
        lastWriteRef.current = now;
        writeBroadcastCoords(latitude, longitude);
      },
      (err) => {
        setBroadcastError(err.message || 'Location permission denied');
        setInternalBroadcasting(false);
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [onToggleBroadcast, internalBroadcasting, broadcastTarget?.collection, broadcastTarget?.id, writeBroadcastCoords]);

  const handleBroadcastClick = () => {
    if (onToggleBroadcast) {
      onToggleBroadcast();
      return;
    }
    if (!broadcastTarget) return;
    setInternalBroadcasting((prev) => !prev);
  };

  const effectiveRiderLat = liveTracked?.lat ?? riderLat;
  const effectiveRiderLng = liveTracked?.lng ?? riderLng;
  const effectiveRiderLabel = liveTracked?.riderName ?? riderLabel;
  const effectiveRiderUpdatedAt = liveTracked?.updatedAt ?? broadcastLastUpdated ?? undefined;

  const hasPickup = typeof pickupLat === 'number' && typeof pickupLng === 'number';
  const hasDropoff = typeof dropoffLat === 'number' && typeof dropoffLng === 'number';
  const hasRider = typeof effectiveRiderLat === 'number' && typeof effectiveRiderLng === 'number';
  const hasPin = typeof pinLat === 'number' && typeof pinLng === 'number';

  // Fetch real Kampala street route from OSRM between pickup and drop-off (does not re-fetch on every GPS tick)
  useEffect(() => {
    if (!hasPickup || !hasDropoff) {
      setRoadCoords(null);
      return;
    }

    const controller = new AbortController();
    const coordString = `${pickupLng!},${pickupLat!};${dropoffLng!},${dropoffLat!}`;
    const url = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const route = data?.routes?.[0];
        const rawCoords: [number, number][] | undefined = route?.geometry?.coordinates;
        if (Array.isArray(rawCoords) && rawCoords.length > 1) {
          const latLngs: [number, number][] = rawCoords.map(([lng, lat]) => [lat, lng]);
          setRoadCoords(latLngs);
          onRouteCalculated?.({
            distanceKm: Math.max(0.2, Number(((route.distance || 0) / 1000).toFixed(1))),
            durationMin: Math.max(2, Math.round((route.duration || 0) / 60)),
            isRoadRoute: true,
          });
        } else {
          setRoadCoords(null);
        }
      })
      .catch(() => {
        setRoadCoords(null);
      });

    return () => controller.abort();
  }, [hasPickup, hasDropoff, pickupLat, pickupLng, dropoffLat, dropoffLng]);

  const fallbackRoute = useMemo<[number, number][]>(() => {
    const line: [number, number][] = [];
    if (hasPickup) line.push([pickupLat!, pickupLng!]);
    if (hasDropoff) line.push([dropoffLat!, dropoffLng!]);
    return line;
  }, [hasPickup, hasDropoff, pickupLat, pickupLng, dropoffLat, dropoffLng]);

  const activePolyline = roadCoords && roadCoords.length > 1 ? roadCoords : fallbackRoute;

  const allJobPoints = useMemo<[number, number][]>(() => {
    const list: [number, number][] = [];
    jobMarkers.forEach((j) => {
      list.push([j.pickupLat, j.pickupLng]);
      list.push([j.dropoffLat, j.dropoffLng]);
    });
    return list;
  }, [jobMarkers]);

  // Exclude live rider ticks when tracking a route so user's zoom & pan stay untouched
  const routeFocusPoints = useMemo<[number, number][]>(() => {
    if (hasPickup && hasDropoff) {
      return [
        [pickupLat!, pickupLng!],
        [dropoffLat!, dropoffLng!],
      ];
    }
    if (allJobPoints.length > 0) return allJobPoints;
    if (hasPin) return [[pinLat!, pinLng!]];
    const onlinePts = liveBeacons
      .filter((b) => b.isOnline && typeof b.lat === 'number' && typeof b.lng === 'number')
      .map((b): [number, number] => [b.lat, b.lng]);
    if (onlinePts.length > 0) return onlinePts;
    return [DEFAULT_KAMPALA];
  }, [hasPickup, hasDropoff, pickupLat, pickupLng, dropoffLat, dropoffLng, allJobPoints, hasPin, pinLat, pinLng, liveBeacons]);

  const initialCenter = useMemo<[number, number]>(
    () =>
      hasRider
        ? [effectiveRiderLat!, effectiveRiderLng!]
        : hasPin
        ? [pinLat!, pinLng!]
        : routeFocusPoints[0] || DEFAULT_KAMPALA,
    []
  );

  const threeDFocusCoords = useMemo<[number, number] | undefined>(() => {
    if (hasRider) return [effectiveRiderLat!, effectiveRiderLng!];
    if (hasPin) return [pinLat!, pinLng!];
    if (hasDropoff) return [dropoffLat!, dropoffLng!];
    if (hasPickup) return [pickupLat!, pickupLng!];
    return undefined;
  }, [hasRider, hasPin, hasDropoff, hasPickup, effectiveRiderLat, effectiveRiderLng, pinLat, pinLng, dropoffLat, dropoffLng, pickupLat, pickupLng]);

  return (
    <div
      className={`w-full relative z-0 overflow-hidden ${heightClassName} ${
        rounded ? 'rounded-xl' : ''
      } ${borderless ? '' : 'border border-zinc-200 dark:border-zinc-800'}`}
    >
      <MapContainer
        center={initialCenter}
        zoom={13}
        maxZoom={19}
        zoomControl={false}
        scrollWheelZoom={true}
        className="w-full h-full ozara-leaflet-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <MapViewportController
          routeFocusPoints={routeFocusPoints}
          riderCoords={hasRider ? [effectiveRiderLat!, effectiveRiderLng!] : undefined}
          recenterSignal={recenterSignal}
          fitAllSignal={fitAllSignal}
          allJobPoints={allJobPoints}
          is3D={is3D}
        />

        <OsmBuildingsController
          enabled={is3D}
          focusCoords={threeDFocusCoords}
          onLoadingChange={setIs3DLoading}
          onError={setThreeDError}
        />

        {/* Road route outline + emerald stroke between pickup and drop-off */}
        {activePolyline.length > 1 && (
          <>
            <Polyline
              positions={activePolyline}
              pathOptions={{
                color: '#064e3b',
                weight: 7,
                opacity: 0.25,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
            <Polyline
              positions={activePolyline}
              pathOptions={{
                color: '#00B53F',
                weight: 4,
                opacity: 0.92,
                lineCap: 'round',
                lineJoin: 'round',
                dashArray: roadCoords ? undefined : '8 7',
              }}
            />
          </>
        )}

        {/* Clickable Available Job Pins */}
        {jobMarkers.map((job) => {
          const isSelected = job.id === selectedJobId;
          return (
            <Marker
              key={job.id}
              position={[job.pickupLat, job.pickupLng]}
              icon={createJobPriceIcon(job.feeUgx, isSelected)}
              eventHandlers={{
                click: () => onSelectJob?.(job.id),
              }}
            >
              <Popup>
                <div className="text-xs space-y-0.5 min-w-[140px]">
                  <div className="font-bold text-zinc-900">{job.title}</div>
                  <div className="text-zinc-600">
                    {job.pickupLabel} → {job.dropoffLabel}
                  </div>
                  <div className="font-mono font-bold text-[#00B53F]">
                    {formatUGX(job.feeUgx)}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Active Route Pickup & Drop-off Markers */}
        {hasPickup && (
          <Marker
            position={[pickupLat!, pickupLng!]}
            icon={pickupIcon}
            draggable={Boolean(onDragPickupLocation)}
            eventHandlers={{
              dragend: (e) => {
                if (!onDragPickupLocation) return;
                const pos = (e.target as L.Marker).getLatLng();
                onDragPickupLocation({
                  lat: Number(pos.lat.toFixed(6)),
                  lng: Number(pos.lng.toFixed(6)),
                });
              },
            }}
          >
            <Popup>
              <div className="text-xs font-semibold">Pickup: {pickupLabel}</div>
            </Popup>
          </Marker>
        )}

        {hasDropoff && (
          <Marker
            position={[dropoffLat!, dropoffLng!]}
            icon={dropoffIcon}
            draggable={Boolean(onDragDropoffLocation)}
            eventHandlers={{
              dragend: (e) => {
                if (!onDragDropoffLocation) return;
                const pos = (e.target as L.Marker).getLatLng();
                onDragDropoffLocation({
                  lat: Number(pos.lat.toFixed(6)),
                  lng: Number(pos.lng.toFixed(6)),
                });
              },
            }}
          >
            <Popup>
              <div className="text-xs font-semibold">Drop-off: {dropoffLabel}</div>
            </Popup>
          </Marker>
        )}

        {/* Real-Time Streaming Fleet Beacons (Bikes / Cars / Vans) */}
        {liveBeacons
          .filter((b) => b.isOnline && typeof b.lat === 'number' && typeof b.lng === 'number')
          .map((beacon) => (
            <Marker
              key={`beacon-${beacon.id}`}
              position={[beacon.lat, beacon.lng]}
              icon={createLiveBeaconIcon(beacon.vehicleType, beacon.name)}
            >
              <Popup>
                <div className="text-xs space-y-0.5 min-w-[130px]">
                  <div className="font-bold text-zinc-900">{beacon.name}</div>
                  <div className="text-zinc-600">
                    {beacon.vehicleType}
                    {beacon.plateNumber ? ` • ${beacon.plateNumber}` : ''}
                  </div>
                  <div className="text-[#00B53F] font-semibold">
                    Live GPS · {formatUpdatedTime(beacon.updatedAt)}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

        <PinPickerController
          pinLat={pinLat}
          pinLng={pinLng}
          onPickLocation={onPickLocation}
        />

        {hasPin && (
          <Marker
            position={[pinLat!, pinLng!]}
            icon={dropoffIcon}
            draggable={Boolean(onPickLocation)}
            eventHandlers={{
              dragend: (e) => {
                if (!onPickLocation) return;
                const marker = e.target as L.Marker;
                const pos = marker.getLatLng();
                onPickLocation({
                  lat: Number(pos.lat.toFixed(6)),
                  lng: Number(pos.lng.toFixed(6)),
                });
              },
            }}
          >
            <Popup>
              <div className="text-xs font-semibold">{pinLabel}</div>
            </Popup>
          </Marker>
        )}

        {/* Imperative Smooth Motorcycle Marker + Dashed Route Line to Customer Drop-off */}
        <LiveRiderTrackingLayer
          riderLat={effectiveRiderLat}
          riderLng={effectiveRiderLng}
          riderLabel={effectiveRiderLabel}
          riderUpdatedAt={effectiveRiderUpdatedAt}
          dropoffLat={dropoffLat}
          dropoffLng={dropoffLng}
        />
      </MapContainer>

      {/* FLOATING 2D / 3D TOGGLE (Top-Right Corner) */}
      {enable3DToggle && (
        <div className={`absolute right-3 ${controlsTopClassName} z-[450] flex flex-col items-end gap-1.5`}>
          <button
            type="button"
            onClick={() => setIs3D((prev) => !prev)}
            aria-pressed={is3D}
            aria-label={is3D ? 'Switch map to 2D view' : 'Switch map to 3D buildings view'}
            title={is3D ? 'Switch to 2D view' : 'Switch to 3D buildings (Zoom 16+)'}
            className={`h-9 px-3 rounded-full backdrop-blur-md border shadow-lg inline-flex items-center gap-1.5 text-xs font-bold transition cursor-pointer ${
              is3D
                ? 'bg-[#00B53F] border-[#009b35] text-white'
                : 'bg-white/95 dark:bg-zinc-900/95 border-zinc-200/90 dark:border-zinc-700/90 text-zinc-900 dark:text-white hover:bg-white dark:hover:bg-zinc-800'
            }`}
          >
            {is3DLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : is3D ? (
              <Box className="w-3.5 h-3.5" />
            ) : (
              <Layers className="w-3.5 h-3.5 text-[#00B53F]" />
            )}
            <span className="font-mono tracking-tight">{is3D ? '3D' : '2D'}</span>
            <span className={`text-[10px] font-medium ${is3D ? 'text-emerald-100' : 'text-zinc-400'}`}>
              / {is3D ? '2D' : '3D'}
            </span>
          </button>

          {threeDError && (
            <div className="px-2.5 py-1 rounded-lg bg-zinc-950/90 text-amber-300 text-[10px] font-medium shadow">
              {threeDError}
            </div>
          )}
        </div>
      )}

      {/* OPTIONAL FLOATING RIDER GPS BROADCAST TOGGLE */}
      {showBroadcastToggle && (broadcastTarget || onToggleBroadcast) && (
        <div className="absolute bottom-3 left-3 z-[450] flex flex-col items-start gap-1">
          <button
            type="button"
            onClick={handleBroadcastClick}
            className={`h-9 px-3.5 rounded-full shadow-lg border backdrop-blur-md inline-flex items-center gap-2 text-xs font-bold transition cursor-pointer ${
              isBroadcasting
                ? 'bg-red-600 hover:bg-red-700 border-red-500 text-white'
                : 'bg-zinc-950/95 hover:bg-zinc-900 border-zinc-700 text-white'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${isBroadcasting ? 'animate-pulse' : 'text-[#00B53F]'}`} />
            <span>
              {isBroadcasting ? 'Stop Live GPS Broadcast' : 'Start Live GPS Broadcast'}
            </span>
          </button>
          {(broadcastLastUpdated || broadcastError) && (
            <div className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-zinc-900/90 backdrop-blur text-[10px] font-mono text-zinc-700 dark:text-zinc-200 shadow border border-zinc-200/80 dark:border-zinc-800">
              {broadcastError
                ? broadcastError
                : `Synced ${formatUpdatedTime(broadcastLastUpdated)}`}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
