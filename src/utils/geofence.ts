// Kathmandu city boundary (approximate polygon)
// Center: 27.7172° N, 85.3240° E

export const KATHMANDU_CENTER: [number, number] = [85.3240, 27.7172];

export const KATHMANDU_BOUNDS = {
  north: 27.80,
  south: 27.60,
  east: 85.45,
  west: 85.20,
};

/**
 * Check if a coordinate is within Kathmandu city limits
 */
export function isWithinKathmandu(lng: number, lat: number): boolean {
  return (
    lat >= KATHMANDU_BOUNDS.south &&
    lat <= KATHMANDU_BOUNDS.north &&
    lng >= KATHMANDU_BOUNDS.west &&
    lng <= KATHMANDU_BOUNDS.east
  );
}

/**
 * Get distance in km between two coordinates (Haversine formula)
 */
export function getDistance(
  lng1: number,
  lat1: number,
  lng2: number,
  lat2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
