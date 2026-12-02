export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_M = 6_371_000;
const toRad = (deg: number): number => (deg * Math.PI) / 180;

/** Straight-line (great-circle) distance in meters between two points (haversine formula). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Decay scale from the team doc: proximity = exp(-d / 300), d in meters. */
export const PROXIMITY_SCALE_METERS = 300;

/** 1 at distance 0 (same building), falling toward 0 as the distance grows. */
export function proximityScore(
  distance: number,
  scale: number = PROXIMITY_SCALE_METERS,
): number {
  if (!Number.isFinite(distance) || !Number.isFinite(scale) || scale <= 0) {
    throw new Error("Distance and scale must be finite, and scale must be positive.");
  }

  if (distance <= 0) return 1;
  return Math.exp(-distance / scale);
}

/** Convenience: proximity term for two building locations. */
export function proximityBetween(a: LatLng, b: LatLng): number {
  return proximityScore(distanceMeters(a, b));
}
