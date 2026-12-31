import { haversineKm } from './locationDetect';

export interface KampalaArea {
  name: string;
  lat: number;
  lng: number;
}

export const KAMPALA_CENTER = { lat: 0.3136, lng: 32.5811 };
export const BASE_DELIVERY_FEE_UGX = 5000;
export const EXTRA_FEE_PER_KM_UGX = 1000;
export const FREE_BASE_RADIUS_KM = 3;
export const MAX_DELIVERY_FEE_UGX = 25000;

export const KAMPALA_AREAS: KampalaArea[] = [
  { name: 'Kampala Central', lat: 0.3136, lng: 32.5811 },
  { name: 'Nakasero', lat: 0.3245, lng: 32.5784 },
  { name: 'Kololo', lat: 0.3304, lng: 32.5964 },
  { name: 'Ntinda', lat: 0.3547, lng: 32.6164 },
  { name: 'Bukoto', lat: 0.3514, lng: 32.5982 },
  { name: 'Kamwokya', lat: 0.3406, lng: 32.5858 },
  { name: 'Wandegeya', lat: 0.3308, lng: 32.5724 },
  { name: 'Makerere', lat: 0.3352, lng: 32.5681 },
  { name: 'Bugolobi', lat: 0.3168, lng: 32.6208 },
  { name: 'Lugogo', lat: 0.3274, lng: 32.6075 },
  { name: 'Naguru', lat: 0.3391, lng: 32.6081 },
  { name: 'Muyenga', lat: 0.2943, lng: 32.6152 },
  { name: 'Kabalagala', lat: 0.2974, lng: 32.6015 },
  { name: 'Makindye', lat: 0.2818, lng: 32.5844 },
  { name: 'Nsambya', lat: 0.2981, lng: 32.5877 },
  { name: 'Katwe', lat: 0.3001, lng: 32.5729 },
  { name: 'Mengo', lat: 0.3054, lng: 32.5597 },
  { name: 'Rubaga', lat: 0.3025, lng: 32.5517 },
  { name: 'Kasubi', lat: 0.3282, lng: 32.5504 },
  { name: 'Kawempe', lat: 0.3712, lng: 32.5621 },
  { name: 'Bwaise', lat: 0.3511, lng: 32.5612 },
  { name: 'Kisaasi', lat: 0.3701, lng: 32.6012 },
  { name: 'Kyambogo', lat: 0.3499, lng: 32.6296 },
  { name: 'Banda', lat: 0.3492, lng: 32.6345 },
  { name: 'Kireka', lat: 0.3474, lng: 32.6487 },
  { name: 'Bweyogerere', lat: 0.3502, lng: 32.6626 },
  { name: 'Naalya', lat: 0.3718, lng: 32.6392 },
  { name: 'Namugongo', lat: 0.3866, lng: 32.6521 },
  { name: 'Najjera', lat: 0.3775, lng: 32.6248 },
  { name: 'Kira', lat: 0.3917, lng: 32.6401 },
  { name: 'Luzira', lat: 0.3023, lng: 32.6494 },
  { name: 'Mutungo', lat: 0.3125, lng: 32.6396 },
  { name: 'Lubowa', lat: 0.2528, lng: 32.5712 },
  { name: 'Zana', lat: 0.2446, lng: 32.5608 },
  { name: 'Nansana', lat: 0.3647, lng: 32.5278 },
  { name: 'Busega', lat: 0.3106, lng: 32.5245 },
  { name: 'Wakiso', lat: 0.4044, lng: 32.4594 },
  { name: 'Mukono', lat: 0.3533, lng: 32.7553 },
  { name: 'Entebbe', lat: 0.0512, lng: 32.4637 },
];

export function resolveKampalaAreaCoords(areaName?: string): { lat: number; lng: number } {
  if (!areaName) return KAMPALA_CENTER;
  const clean = areaName.trim().toLowerCase();
  const exact = KAMPALA_AREAS.find((a) => a.name.toLowerCase() === clean);
  if (exact) return { lat: exact.lat, lng: exact.lng };
  const partial = KAMPALA_AREAS.find(
    (a) => clean.includes(a.name.toLowerCase()) || a.name.toLowerCase().includes(clean)
  );
  if (partial) return { lat: partial.lat, lng: partial.lng };
  return KAMPALA_CENTER;
}

export function calculateKampalaDeliveryFee(
  pickupLat: number,
  pickupLng: number,
  dropoffLat: number,
  dropoffLng: number
): { distanceKm: number; feeUgx: number } {
  const rawDistance = haversineKm(pickupLat, pickupLng, dropoffLat, dropoffLng);
  const distanceKm = Math.max(0.8, Number(rawDistance.toFixed(1)));
  if (distanceKm <= FREE_BASE_RADIUS_KM) {
    return { distanceKm, feeUgx: BASE_DELIVERY_FEE_UGX };
  }
  const extraKm = distanceKm - FREE_BASE_RADIUS_KM;
  const rawFee = BASE_DELIVERY_FEE_UGX + extraKm * EXTRA_FEE_PER_KM_UGX;
  const roundedFee = Math.round(rawFee / 500) * 500;
  return {
    distanceKm,
    feeUgx: Math.min(MAX_DELIVERY_FEE_UGX, Math.max(BASE_DELIVERY_FEE_UGX, roundedFee)),
  };
}

export function formatDeliveryStatusLabel(status: string): string {
  switch (status) {
    case 'waiting_for_rider':
      return 'Waiting for Rider';
    case 'accepted':
      return 'Rider Assigned';
    case 'picked_up':
      return 'On the Way';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function calculateRideFare(
  vehicleType: 'Boda Boda' | 'Car' | 'Bicycle' | 'Van',
  pickupLat: number,
  pickupLng: number,
  dropoffLat: number,
  dropoffLng: number
): { distanceKm: number; fareUgx: number } {
  const rawDistance = haversineKm(pickupLat, pickupLng, dropoffLat, dropoffLng);
  const distanceKm = Math.max(0.8, Number(rawDistance.toFixed(1)));
  const rates: Record<'Boda Boda' | 'Car' | 'Bicycle' | 'Van', { base: number; perKm: number; min: number }> = {
    'Boda Boda': { base: 2500, perKm: 900, min: 3000 },
    Bicycle: { base: 2000, perKm: 600, min: 2500 },
    Car: { base: 7000, perKm: 1800, min: 8000 },
    Van: { base: 14000, perKm: 2800, min: 15000 },
  };
  const cfg = rates[vehicleType] || rates['Boda Boda'];
  const extraKm = Math.max(0, distanceKm - 1.5);
  const rawFare = cfg.base + extraKm * cfg.perKm;
  const rounded = Math.round(rawFare / 500) * 500;
  return {
    distanceKm,
    fareUgx: Math.max(cfg.min, Math.min(250000, rounded)),
  };
}

export function formatRideStatusLabel(status: string): string {
  switch (status) {
    case 'searching':
      return 'Finding Nearby Driver';
    case 'accepted':
      return 'Driver On The Way';
    case 'arrived':
      return 'Driver Arrived at Pickup';
    case 'in_progress':
      return 'Trip In Progress';
    case 'completed':
      return 'Trip Completed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

