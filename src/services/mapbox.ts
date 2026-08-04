// Mapbox service for routing and geocoding

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

if (!MAPBOX_TOKEN) {
  console.warn(
    '⚠️ VITE_MAPBOX_TOKEN is not set. Please add it to your .env file.\n' +
    'Get your token at: https://account.mapbox.com/access-tokens/'
  );
}

export interface RouteStep {
  distance: number; // meters
  duration: number; // seconds
  maneuver: {
    instruction: string;
    type: string;
    modifier?: string;
    location: [number, number];
  };
}

export interface RouteLeg {
  distance: number;
  duration: number;
  steps: RouteStep[];
}

export interface RouteResult {
  duration: number; // seconds
  distance: number; // meters
  geometry: {
    type: string;
    coordinates: [number, number][];
  };
  legs: RouteLeg[];
}

export interface DirectionsResponse {
  routes: RouteResult[];
  waypoints: { location: [number, number]; name: string }[];
}

/**
 * Get directions between two points
 */
export async function getDirections(
  start: [number, number],
  end: [number, number],
  profile: 'driving' | 'driving-traffic' = 'driving-traffic'
): Promise<DirectionsResponse | null> {
  if (!MAPBOX_TOKEN) {
    console.error('Mapbox token not configured');
    return null;
  }

  try {
    const url = `https://api.mapbox.com/directions/v5/mapbox/${profile}/${start[0]},${start[1]};${end[0]},${end[1]}?` +
      `alternatives=true&geometries=geojson&overview=full&steps=true&access_token=${MAPBOX_TOKEN}`;
    
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch directions');
    
    return await response.json();
  } catch (error) {
    console.error('Directions API error:', error);
    return null;
  }
}

export interface GeocodingResult {
  place_name: string;
  center: [number, number];
}

/**
 * Search for places (geocoding)
 */
export async function searchPlaces(
  query: string,
  proximity?: [number, number]
): Promise<GeocodingResult[]> {
  if (!MAPBOX_TOKEN || !query.trim()) return [];

  try {
    const proximityParam = proximity ? `&proximity=${proximity[0]},${proximity[1]}` : '';
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?` +
      `access_token=${MAPBOX_TOKEN}${proximityParam}&country=np&limit=5`;
    
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to geocode');
    
    const data = await response.json();
    return data.features.map((f: { place_name: string; center: [number, number] }) => ({
      place_name: f.place_name,
      center: f.center,
    }));
  } catch (error) {
    console.error('Geocoding error:', error);
    return [];
  }
}

/**
 * Format duration to human readable string
 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMins = minutes % 60;
  return `${hours}h ${remainingMins}m`;
}

/**
 * Format distance to human readable string
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Check if Mapbox token is configured
 */
export function isMapboxConfigured(): boolean {
  return !!MAPBOX_TOKEN;
}

/**
 * Get Mapbox access token
 */
export function getMapboxToken(): string {
  return MAPBOX_TOKEN || '';
}
