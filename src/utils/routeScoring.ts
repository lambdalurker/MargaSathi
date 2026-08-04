import type { LucideIcon } from 'lucide-react';
import { Ambulance, Car } from 'lucide-react';
import type { Obstacle } from '@/services/obstacles';
import { getDistance } from './geofence';

export type ProfileType = 'ambulance' | 'fourWheeler';

interface RouteScore {
  score: number;
  adjustedDuration: number;
  obstacleCount: number;
}

export interface JamAlert {
  hasJam: boolean;
  severity: 'low' | 'medium' | 'high';
  distanceToJam: number; // meters
  jamObstacles: Obstacle[];
}

/**
 * Detect traffic jam risk for a route
 */
export function detectJamRisk(
  route: {
    duration: number;
    distance: number;
    geometry: { coordinates: [number, number][] };
  },
  obstacles: Obstacle[]
): JamAlert {
  const jamObstacles: Obstacle[] = [];
  let minDistanceToJam = Infinity;

  // Check for jam obstacles along route
  route.geometry.coordinates.forEach(([lng, lat]) => {
    obstacles.forEach((obstacle) => {
      if (obstacle.type === 'trafficJam' || obstacle.type === 'roadblock') {
        const dist = getDistance(lng, lat, obstacle.lng, obstacle.lat);
        const radiusKm = obstacle.radius / 1000;
        
        if (dist <= radiusKm * 2) { // Check within 2x radius for early warning
          if (!jamObstacles.find(o => o.id === obstacle.id)) {
            jamObstacles.push(obstacle);
          }
          const distanceMeters = dist * 1000;
          if (distanceMeters < minDistanceToJam) {
            minDistanceToJam = distanceMeters;
          }
        }
      }
    });
  });

  // Calculate average speed (m/s)
  const avgSpeed = route.distance / route.duration;
  
  // Low speed threshold (~15 km/h = 4.17 m/s indicates heavy traffic)
  const isSlowRoute = avgSpeed < 5;
  
  // Determine jam severity
  let severity: 'low' | 'medium' | 'high' = 'low';
  const jamCount = jamObstacles.length;
  
  if (jamCount >= 3 || (jamCount >= 1 && isSlowRoute)) {
    severity = 'high';
  } else if (jamCount >= 2 || isSlowRoute) {
    severity = 'medium';
  } else if (jamCount >= 1) {
    severity = 'low';
  }

  return {
    hasJam: jamCount > 0 || isSlowRoute,
    severity,
    distanceToJam: minDistanceToJam === Infinity ? 0 : Math.round(minDistanceToJam),
    jamObstacles,
  };
}

/**
 * Score a route based on profile type and obstacles
 * Lower score = better route
 */
export function scoreRoute(
  route: {
    duration: number; // seconds
    distance: number; // meters
    geometry: { coordinates: [number, number][] };
  },
  profile: ProfileType,
  obstacles: Obstacle[]
): RouteScore {
  let score = 0;
  let obstacleCount = 0;
  let obstaclePenalty = 0;

  // Check route against obstacles
  route.geometry.coordinates.forEach(([lng, lat]) => {
    obstacles.forEach((obstacle) => {
      const dist = getDistance(lng, lat, obstacle.lng, obstacle.lat);
      const radiusKm = obstacle.radius / 1000;
      
      if (dist <= radiusKm) {
        obstacleCount++;
        // Severity multiplier
        const severityMult = obstacle.severity === 'high' ? 3 : obstacle.severity === 'medium' ? 2 : 1;
        
        // Obstacle type multiplier - jams/roadblocks/floods are most severe
        let typeMult = 1;
        if (obstacle.type === 'trafficJam' || obstacle.type === 'roadblock' || obstacle.type === 'flood') {
          typeMult = profile === 'ambulance' ? 3 : 1.5;
        }
        
        obstaclePenalty += severityMult * typeMult * (1 - dist / radiusKm);
      }
    });
  });

  // Profile-specific scoring
  switch (profile) {
    case 'ambulance':
      // Heavily weight duration and obstacles - fastest route avoiding all obstacles
      score = route.duration * 2.0 + obstaclePenalty * 800;
      break;
    case 'fourWheeler':
      // Balance between time, distance, and obstacles
      score = route.duration * 1.2 + route.distance * 0.003 + obstaclePenalty * 150;
      break;
  }

  // Adjusted duration accounting for obstacles
  const adjustedDuration = route.duration + obstaclePenalty * 60;

  return { score, adjustedDuration, obstacleCount };
}

/**
 * Migrate old profile to new profile types
 */
export function migrateProfile(savedProfile: string): ProfileType {
  if (savedProfile === 'ambulance') return 'ambulance';
  // Migrate delivery and commuter to fourWheeler
  return 'fourWheeler';
}

/**
 * Get profile display info
 */
export function getProfileInfo(profile: ProfileType): { icon: LucideIcon; name: string; description: string } {
  const profiles: Record<ProfileType, { icon: LucideIcon; name: string; description: string }> = {
    ambulance: {
      name: 'Ambulance',
      icon: Ambulance,
      description: 'Fastest route, avoid all obstacles',
    },
    fourWheeler: {
      name: 'Four-Wheeler',
      icon: Car,
      description: 'Jam detection + route alerts',
    },
  };
  return profiles[profile];
}
