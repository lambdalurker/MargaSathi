import type { LucideIcon } from 'lucide-react';
import { Car, Construction, HardHat, Droplets, AlertTriangle } from 'lucide-react';

export type ObstacleType = 'trafficJam' | 'roadblock' | 'construction' | 'flood' | 'other';
export type ObstacleSeverity = 'low' | 'medium' | 'high';

export interface Obstacle {
  id: string;
  type: ObstacleType;
  severity: ObstacleSeverity;
  lat: number;
  lng: number;
  radius: number; // meters
  createdAt: number;
  expiresAt: number;
}

const EXPIRY_MINUTES = 60;

/**
 * Get all active obstacles (not expired)
 */
export async function getObstacles(): Promise<Obstacle[]> {
  try {
    const res = await fetch('/api/obstacles');
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

/**
 * Add a new obstacle
 */
export async function addObstacle(
  type: ObstacleType,
  severity: ObstacleSeverity,
  lat: number,
  lng: number
): Promise<Obstacle> {
  const token = localStorage.getItem('token');
  const now = Date.now();
  
  // Radius based on severity
  const radiusMap = { low: 50, medium: 100, high: 200 };
  
  const obstacle: Obstacle = {
    id: `obs_${now}_${Math.random().toString(36).substr(2, 9)}`,
    type,
    severity,
    lat,
    lng,
    radius: radiusMap[severity],
    createdAt: now,
    expiresAt: now + EXPIRY_MINUTES * 60 * 1000,
  };
  
  const res = await fetch('/api/obstacles', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify(obstacle)
  });

  if (!res.ok) {
    throw new Error('Failed to add obstacle');
  }
  
  return obstacle;
}

/**
 * Get obstacles reported by the current logged-in user
 */
export async function getMyObstacles(): Promise<Obstacle[]> {
  const token = localStorage.getItem('token');
  try {
    const res = await fetch('/api/obstacles/my', {
      headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

/**
 * Update an existing obstacle's type and severity (owner only)
 */
export async function updateObstacle(
  id: string,
  type: ObstacleType,
  severity: ObstacleSeverity
): Promise<void> {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api/obstacles/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ type, severity }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Failed to update obstacle');
  }
}

/**
 * Remove an obstacle by ID
 */
export async function removeObstacle(id: string): Promise<void> {
  const token = localStorage.getItem('token');
  await fetch(`/api/obstacles/${id}`, {
    method: 'DELETE',
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    }
  });
}

/**
 * Get obstacle type display info
 */
export function getObstacleInfo(type: ObstacleType): { icon: LucideIcon; label: string; color: string } {
  const types: Record<ObstacleType, { icon: LucideIcon; label: string; color: string }> = {
    trafficJam: { icon: Car, label: 'Traffic Jam', color: '#ef4444' },
    roadblock: { icon: Construction, label: 'Roadblock', color: '#f97316' },
    construction: { icon: HardHat, label: 'Construction', color: '#eab308' },
    flood: { icon: Droplets, label: 'Flood', color: '#3b82f6' },
    other: { icon: AlertTriangle, label: 'Other', color: '#6b7280' },
  };
  return types[type];
}

/**
 * Get obstacle icon as inline SVG string for use in map marker HTML
 */
export function getObstacleIconSvg(type: ObstacleType, color = 'white'): string {
  const svgs: Record<ObstacleType, string> = {
    // Car silhouette
    trafficJam: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17H5v1a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1Z"/><path d="M5 15 6.5 9h11L19 15"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>`,
    // Construction/barrier
    roadblock: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="m2 10 20-4"/><path d="m2 14 20-4"/></svg>`,
    // Hard hat
    construction: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v2z"/><path d="M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5"/><path d="M4 15V9a8 8 0 0 1 16 0v6"/></svg>`,
    // Droplets
    flood: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/></svg>`,
    // Warning triangle
    other: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
  };
  return svgs[type];
}

export function getAvoidanceReason(obstacles: Obstacle[]): string {
  if (obstacles.length === 0) return '';
  
  const highSeverity = obstacles.filter(o => o.severity === 'high');
  const criticalTypes = obstacles.filter(o => 
    o.type === 'flood' || o.type === 'roadblock'
  );
  
  if (highSeverity.length > 0) {
    const types = [...new Set(highSeverity.map(o => getObstacleInfo(o.type).label))];
    return `Avoiding ${types.join(' & ')} (high severity)`;
  }
  
  if (criticalTypes.length > 0) {
    const types = [...new Set(criticalTypes.map(o => getObstacleInfo(o.type).label))];
    return `Route blocked by ${types.join(' & ')}`;
  }
  
  return `Avoiding ${obstacles.length} obstacle${obstacles.length > 1 ? 's' : ''}`;
}
