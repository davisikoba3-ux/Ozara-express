import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatUGX } from '../utils/format';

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
  jobMarkers?: MapJobMarker[];
  selectedJobId?: string | null;
  onSelectJob?: (id: string) => void;
  onRouteCalculated?: (metrics: RouteMetrics) => void;
  recenterSignal?: number;
  fitAllSignal?: number;
  heightClassName?: string;
  rounded?: boolean;
  borderless?: boolean;
}

const DEFAULT_KAMPALA: [number, number] = [0.3163, 32.5822];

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

const riderIcon = L.divIcon({
  className: 'ozara-map-pin',
  html: `<div style="position:relative;width:38px;height:38px;display:flex;align-items:center;justify-content:center;">
    <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,0.28);animation:sellPulseRing 2.1s ease-out infinite;"></span>
    <div style="position:relative;width:24px;height:24px;border-radius:9999px;background:#2563eb;color:#fff;border:3px solid #fff;box-shadow:0 3px 12px rgba(37,99,235,0.6);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:10px;font-family:'Plus Jakarta Sans',sans-serif;">R</div>
  </div>`,
  iconSize: [38, 38],
  iconAnchor: [19, 19],
});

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

const MapViewportController: React.FC<{
  points: [number, number][];
  riderCoords?: [number, number];
  recenterSignal?: number;
  fitAllSignal?: number;
  allJobPoints: [number, number][];
}> = ({ points, riderCoords, recenterSignal, fitAllSignal, allJobPoints }) => {
  const map = useMap();

  // Keep Leaflet tiles crisp on container resize / layout changes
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

  // Fit active route bounds when route points change
  const pointsKey = useMemo(
    () => points.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join('|'),
    [points]
  );

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.flyTo(points[0], 14, { duration: 0.7 });
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, {
      paddingTopLeft: [48, 84],
      paddingBottomRight: [48, 84],
      maxZoom: 15,
      animate: true,
    });
  }, [map, pointsKey]);

  // Explicit "Locate Me" trigger
  useEffect(() => {
    if (!recenterSignal || !riderCoords) return;
    map.flyTo(riderCoords, 15, { duration: 0.75 });
  }, [map, recenterSignal]);

  // Explicit "Fit All Jobs" trigger
  useEffect(() => {
    if (!fitAllSignal) return;
    const targets = allJobPoints.length > 0 ? allJobPoints : points;
    if (targets.length === 0) {
      map.flyTo(DEFAULT_KAMPALA, 13, { duration: 0.7 });
      return;
    }
    if (targets.length === 1) {
      map.flyTo(targets[0], 14, { duration: 0.7 });
      return;
    }
    const bounds = L.latLngBounds(targets);
    map.fitBounds(bounds, {
      paddingTopLeft: [48, 84],
      paddingBottomRight: [48, 84],
      maxZoom: 14,
      animate: true,
    });
  }, [map, fitAllSignal]);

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
  jobMarkers = [],
  selectedJobId,
  onSelectJob,
  onRouteCalculated,
  recenterSignal,
  fitAllSignal,
  heightClassName = 'h-64 sm:h-72',
  rounded = true,
  borderless = false,
}) => {
  const hasPickup = typeof pickupLat === 'number' && typeof pickupLng === 'number';
  const hasDropoff = typeof dropoffLat === 'number' && typeof dropoffLng === 'number';
  const hasRider = typeof riderLat === 'number' && typeof riderLng === 'number';

  const [roadCoords, setRoadCoords] = useState<[number, number][] | null>(null);

  // Fetch real Kampala street route from OpenStreetMap OSRM router
  useEffect(() => {
    if (!hasPickup || !hasDropoff) {
      setRoadCoords(null);
      return;
    }

    const controller = new AbortController();
    const waypoints: [number, number][] = hasRider
      ? [
          [riderLng!, riderLat!],
          [pickupLng!, pickupLat!],
          [dropoffLng!, dropoffLat!],
        ]
      : [
          [pickupLng!, pickupLat!],
          [dropoffLng!, dropoffLat!],
        ];

    const coordString = waypoints.map((w) => `${w[0]},${w[1]}`).join(';');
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
  }, [hasPickup, hasDropoff, hasRider, pickupLat, pickupLng, dropoffLat, dropoffLng, riderLat, riderLng]);

  const fallbackRoute = useMemo<[number, number][]>(() => {
    const line: [number, number][] = [];
    if (hasRider) line.push([riderLat!, riderLng!]);
    if (hasPickup) line.push([pickupLat!, pickupLng!]);
    if (hasDropoff) line.push([dropoffLat!, dropoffLng!]);
    return line;
  }, [hasRider, hasPickup, hasDropoff, riderLat, riderLng, pickupLat, pickupLng, dropoffLat, dropoffLng]);

  const activePolyline = roadCoords && roadCoords.length > 1 ? roadCoords : fallbackRoute;

  const allJobPoints = useMemo<[number, number][]>(() => {
    const list: [number, number][] = [];
    jobMarkers.forEach((j) => {
      list.push([j.pickupLat, j.pickupLng]);
      list.push([j.dropoffLat, j.dropoffLng]);
    });
    if (hasRider) list.push([riderLat!, riderLng!]);
    return list;
  }, [jobMarkers, hasRider, riderLat, riderLng]);

  const focusPoints = useMemo<[number, number][]>(() => {
    if (hasPickup && hasDropoff) {
      const list: [number, number][] = [
        [pickupLat!, pickupLng!],
        [dropoffLat!, dropoffLng!],
      ];
      if (hasRider) list.push([riderLat!, riderLng!]);
      return list;
    }
    if (allJobPoints.length > 0) return allJobPoints;
    if (hasRider) return [[riderLat!, riderLng!]];
    return [DEFAULT_KAMPALA];
  }, [hasPickup, hasDropoff, hasRider, pickupLat, pickupLng, dropoffLat, dropoffLng, riderLat, riderLng, allJobPoints]);

  const initialCenter = useMemo<[number, number]>(
    () => focusPoints[0] || DEFAULT_KAMPALA,
    []
  );

  return (
    <div
      className={`w-full relative z-0 overflow-hidden ${heightClassName} ${
        rounded ? 'rounded-xl' : ''
      } ${borderless ? '' : 'border border-zinc-200 dark:border-zinc-800'}`}
    >
      <MapContainer
        center={initialCenter}
        zoom={13}
        zoomControl={false}
        scrollWheelZoom={true}
        className="w-full h-full ozara-leaflet-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapViewportController
          points={focusPoints}
          riderCoords={hasRider ? [riderLat!, riderLng!] : undefined}
          recenterSignal={recenterSignal}
          fitAllSignal={fitAllSignal}
          allJobPoints={allJobPoints}
        />

        {/* Road route outline + crisp emerald stroke */}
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
                opacity: 0.95,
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
          <Marker position={[pickupLat!, pickupLng!]} icon={pickupIcon}>
            <Popup>
              <div className="text-xs font-semibold">Pickup: {pickupLabel}</div>
            </Popup>
          </Marker>
        )}

        {hasDropoff && (
          <Marker position={[dropoffLat!, dropoffLng!]} icon={dropoffIcon}>
            <Popup>
              <div className="text-xs font-semibold">Drop-off: {dropoffLabel}</div>
            </Popup>
          </Marker>
        )}

        {/* Live Rider GPS Marker */}
        {hasRider && (
          <Marker position={[riderLat!, riderLng!]} icon={riderIcon}>
            <Popup>
              <div className="text-xs font-semibold">{riderLabel || 'Your Location'} (Live)</div>
            </Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
};
