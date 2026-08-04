import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { motion, AnimatePresence } from 'framer-motion';
import { Navigation, AlertTriangle, RefreshCw, Play, X, ChevronUp, MapPin, Crosshair, ChevronLeft, ChevronRight, Square, Hospital } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/SearchInput';
import { BottomSheet } from '@/components/BottomSheet';
import { ProfileSwitcher } from '@/components/ProfileSwitcher';
import { RouteCard, RouteCardSkeleton } from '@/components/RouteCard';
import { ObstacleReportModal } from '@/components/ObstacleReportModal';
import { ProfileCard } from '@/components/ProfileCard';
import {
  getDirections,
  getMapboxToken,
  type RouteResult,
  type GeocodingResult,
} from '@/services/mapbox';
import { getObstacles, getObstacleInfo, getObstacleIconSvg, type Obstacle } from '@/services/obstacles';
import { KATHMANDU_CENTER, isWithinKathmandu } from '@/utils/geofence';
import { scoreRoute, detectJamRisk, migrateProfile, type ProfileType, type JamAlert } from '@/utils/routeScoring';
import { toast } from '@/hooks/use-toast';
import { KATHMANDU_HOSPITALS } from '@/data/hospitals';

const ONBOARDING_KEY = 'margasathi_profile';

interface ScoredRoute extends RouteResult {
  score: number;
  adjustedDuration: number;
  obstacleCount: number;
}

export default function MapPage() {
  const navigate = useNavigate();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const hospitalMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const startMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const endMarkerRef = useRef<mapboxgl.Marker | null>(null);

  // State
  const [profile, setProfile] = useState<ProfileType>('fourWheeler');
  const [startQuery, setStartQuery] = useState('');
  const [endQuery, setEndQuery] = useState('');
  const [startLocation, setStartLocation] = useState<[number, number] | null>(null);
  const [endLocation, setEndLocation] = useState<[number, number] | null>(null);
  const [routes, setRoutes] = useState<ScoredRoute[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [isOutsideKathmandu, setIsOutsideKathmandu] = useState(false);
  const [showSearch, setShowSearch] = useState(true);
  
  // Modal states
  const [showRouteSheet, setShowRouteSheet] = useState(false);
  const [showObstacleModal, setShowObstacleModal] = useState(false);
  const [showProfileSelector, setShowProfileSelector] = useState(false);
  const [obstacleLocation, setObstacleLocation] = useState<[number, number] | null>(null);
  const [isReportingMode, setIsReportingMode] = useState(false);
  const [isPinpointMode, setIsPinpointMode] = useState<'start' | 'end' | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [jamAlert, setJamAlert] = useState<JamAlert | null>(null);
  const [showHospitals, setShowHospitals] = useState(true);

  // Load profile from localStorage and get current location
  useEffect(() => {
    const saved = localStorage.getItem(ONBOARDING_KEY);
    if (saved) {
      // Migrate old profiles (delivery, commuter) to fourWheeler
      const migratedProfile = migrateProfile(saved);
      if (migratedProfile !== saved) {
        localStorage.setItem(ONBOARDING_KEY, migratedProfile);
      }
      setProfile(migratedProfile);
    } else {
      navigate('/', { replace: true });
    }

    // Auto-detect current location on load
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc: [number, number] = [pos.coords.longitude, pos.coords.latitude];
          if (isWithinKathmandu(loc[0], loc[1])) {
            setStartLocation(loc);
            setStartQuery('Current Location');
          }
        },
        (err) => console.log('Geolocation not available:', err.message)
      );
    }
  }, [navigate]);

  // Load obstacles
  useEffect(() => {
    setObstacles(getObstacles());
    const interval = setInterval(() => {
      setObstacles(getObstacles());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Handle map click
  const handleMapClick = useCallback((e: mapboxgl.MapMouseEvent) => {
    const loc: [number, number] = [e.lngLat.lng, e.lngLat.lat];
    
    if (isReportingMode) {
      setObstacleLocation(loc);
      return;
    }
    
    if (isPinpointMode && isWithinKathmandu(loc[0], loc[1])) {
      if (isPinpointMode === 'start') {
        setStartLocation(loc);
        setStartQuery('Pinned Location');
      } else {
        setEndLocation(loc);
        setEndQuery('Pinned Location');
      }
      setIsPinpointMode(null);
      toast({ title: 'Location set', description: 'Tap "Go" or set the other point' });
    } else if (isPinpointMode) {
      toast({ title: 'Outside Kathmandu', description: 'Please select a location within Kathmandu', variant: 'destructive' });
    }
  }, [isReportingMode, isPinpointMode]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    const token = getMapboxToken();
    if (!token) {
      toast({
        title: 'Mapbox not configured',
        description: 'Please set VITE_MAPBOX_TOKEN in your .env file',
        variant: 'destructive',
      });
      return;
    }

    mapboxgl.accessToken = token;
    
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/standard',
      center: KATHMANDU_CENTER,
      zoom: 14,
      pitch: 45,
      bearing: -17,
      antialias: true,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');
    map.current.addControl(
      new mapboxgl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true,
      }),
      'bottom-right'
    );

    map.current.on('load', () => {
      const m = map.current!;
      const layers = m.getStyle().layers;
      const labelLayerId = layers.find(
        (layer) => layer.type === 'symbol' && (layer.layout as any)?.['text-field']
      )?.id;

      m.addLayer(
        {
          id: '3d-buildings',
          source: 'composite',
          'source-layer': 'building',
          filter: ['==', 'extrude', 'true'],
          type: 'fill-extrusion',
          minzoom: 14,
          paint: {
            'fill-extrusion-color': '#aaa',
            'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.05, ['get', 'height']],
            'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.05, ['get', 'min_height']],
            'fill-extrusion-opacity': 0.6,
          },
        },
        labelLayerId
      );

      m.setFog({
        color: 'rgb(186, 210, 235)',
        'high-color': 'rgb(36, 92, 223)',
        'horizon-blend': 0.02,
        'space-color': 'rgb(11, 11, 25)',
        'star-intensity': 0.6,
      });
    });

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Attach click handler (separate effect to update when modes change)
  useEffect(() => {
    if (!map.current) return;
    
    map.current.on('click', handleMapClick);
    return () => {
      map.current?.off('click', handleMapClick);
    };
  }, [handleMapClick]);

  // Handle cursor change for modes
  useEffect(() => {
    if (map.current) {
      map.current.getCanvas().style.cursor = (isReportingMode || isPinpointMode) ? 'crosshair' : '';
    }
  }, [isReportingMode, isPinpointMode]);

  // Draw obstacles on map
  useEffect(() => {
    if (!map.current) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    obstacles.forEach((obstacle) => {
      const info = getObstacleInfo(obstacle.type);
      
      const el = document.createElement('div');
      el.className = 'obstacle-marker';
      el.innerHTML = `
        <div style="
          width: 28px;
          height: 28px;
          background: ${info.color};
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          border: 2px solid white;
        ">${getObstacleIconSvg(obstacle.type)}</div>
      `;

      const marker = new mapboxgl.Marker(el)
        .setLngLat([obstacle.lng, obstacle.lat])
        .addTo(map.current!);
      
      markersRef.current.push(marker);
    });
  }, [obstacles]);

  // Draw hospital markers on map
  useEffect(() => {
    if (!map.current) return;

    // Remove existing hospital markers
    hospitalMarkersRef.current.forEach((m) => m.remove());
    hospitalMarkersRef.current = [];

    if (!showHospitals) return;

    KATHMANDU_HOSPITALS.forEach((hospital) => {
      const el = document.createElement('div');
      el.className = 'hospital-marker';
      
      el.innerHTML = `
        <div style="
          width: 36px;
          height: 36px;
          background: white;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          border: 2px solid #e53935;
          cursor: pointer;
          padding: 4px;
        ">
          <img src="/images/hospital-icon.png" style="width: 24px; height: 24px; object-fit: contain;" alt="Hospital" />
        </div>
      `;

      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(`
        <div style="padding: 8px; min-width: 150px;">
          <strong style="font-size: 14px; color: #1a1a1a;">${hospital.name}</strong>
          <p style="font-size: 12px; color: #666; margin-top: 4px; text-transform: capitalize;">${hospital.type} Hospital</p>
        </div>
      `);

      const marker = new mapboxgl.Marker(el)
        .setLngLat([hospital.lng, hospital.lat])
        .setPopup(popup)
        .addTo(map.current!);
      
      hospitalMarkersRef.current.push(marker);
    });
  }, [showHospitals]);

  // Draw start/end location markers
  useEffect(() => {
    if (!map.current) return;

    // Remove existing start marker
    if (startMarkerRef.current) {
      startMarkerRef.current.remove();
      startMarkerRef.current = null;
    }

    // Add start marker if location exists
    if (startLocation) {
      const startEl = document.createElement('div');
      startEl.innerHTML = `
        <div style="
          width: 36px;
          height: 36px;
          background: hsl(142 71% 45%);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          border: 3px solid white;
        ">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
        </div>
      `;
      startMarkerRef.current = new mapboxgl.Marker(startEl)
        .setLngLat(startLocation)
        .addTo(map.current);
    }
  }, [startLocation]);

  useEffect(() => {
    if (!map.current) return;

    // Remove existing end marker
    if (endMarkerRef.current) {
      endMarkerRef.current.remove();
      endMarkerRef.current = null;
    }

    // Add end marker if location exists
    if (endLocation) {
      const endEl = document.createElement('div');
      endEl.innerHTML = `
        <div style="
          width: 36px;
          height: 36px;
          background: hsl(0 84% 60%);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          border: 3px solid white;
        ">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
            <circle cx="12" cy="10" r="3"/>
          </svg>
        </div>
      `;
      endMarkerRef.current = new mapboxgl.Marker(endEl)
        .setLngLat(endLocation)
        .addTo(map.current);
    }
  }, [endLocation]);

  // Draw routes on map
  const drawRoutes = useCallback((routesList: RouteResult[], selectedIndex: number) => {
    if (!map.current) return;

    routesList.forEach((_, i) => {
      if (map.current!.getLayer(`route-${i}`)) {
        map.current!.removeLayer(`route-${i}`);
      }
      if (map.current!.getSource(`route-${i}`)) {
        map.current!.removeSource(`route-${i}`);
      }
    });

    const sortedIndices = routesList.map((_, i) => i).sort((a, b) => {
      if (a === selectedIndex) return 1;
      if (b === selectedIndex) return -1;
      return 0;
    });

    sortedIndices.forEach((i) => {
      const route = routesList[i];
      const isSelected = i === selectedIndex;

      map.current!.addSource(`route-${i}`, {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString' as const,
            coordinates: route.geometry.coordinates,
          },
        },
      });

      map.current!.addLayer({
        id: `route-${i}`,
        type: 'line',
        source: `route-${i}`,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': isSelected ? '#d24232' : '#94a3b8',
          'line-width': isSelected ? 6 : 4,
          'line-opacity': isSelected ? 1 : 0.6,
        },
      });
    });

    const allCoords = routesList.flatMap((r) => r.geometry.coordinates);
    const bounds = allCoords.reduce(
      (b, coord) => b.extend(coord as [number, number]),
      new mapboxgl.LngLatBounds(allCoords[0] as [number, number], allCoords[0] as [number, number])
    );
    map.current!.fitBounds(bounds, { padding: { top: 100, bottom: 200, left: 40, right: 40 } });
  }, []);

  // Fetch routes
  const fetchRoutes = useCallback(async () => {
    if (!startLocation || !endLocation) return;

    if (!isWithinKathmandu(startLocation[0], startLocation[1]) ||
        !isWithinKathmandu(endLocation[0], endLocation[1])) {
      setIsOutsideKathmandu(true);
      return;
    }

    setIsOutsideKathmandu(false);
    setIsLoading(true);
    // Only show route sheet if not already navigating
    if (!isNavigating) {
      setShowRouteSheet(true);
      setShowSearch(false);
    }

    const result = await getDirections(startLocation, endLocation);
    
    if (result?.routes) {
      const scoredRoutes: ScoredRoute[] = result.routes.map((route) => {
        const { score, adjustedDuration, obstacleCount } = scoreRoute(route, profile, obstacles);
        return { ...route, score, adjustedDuration, obstacleCount };
      }).sort((a, b) => a.score - b.score);

      setRoutes(scoredRoutes);
      setSelectedRouteIndex(0);
      drawRoutes(scoredRoutes, 0);

      // Detect jam risk for Four-Wheeler mode on the best route
      if (profile === 'fourWheeler' && scoredRoutes.length > 0) {
        const jamRisk = detectJamRisk(scoredRoutes[0], obstacles);
        setJamAlert(jamRisk.hasJam ? jamRisk : null);
      } else {
        setJamAlert(null);
      }
    }

    setIsLoading(false);
  }, [startLocation, endLocation, profile, obstacles, drawRoutes, isNavigating]);

  // Re-fetch when locations change
  useEffect(() => {
    if (startLocation && endLocation) {
      fetchRoutes();
    }
  }, [startLocation, endLocation, fetchRoutes]);

  const handleUseCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc: [number, number] = [pos.coords.longitude, pos.coords.latitude];
          setStartLocation(loc);
          setStartQuery('Current Location');
          
          if (!isWithinKathmandu(loc[0], loc[1])) {
            setIsOutsideKathmandu(true);
          }
        },
        () => {
          toast({
            title: 'Location unavailable',
            description: 'Could not get your current location',
            variant: 'destructive',
          });
        }
      );
    }
  };

  const handleStartObstacleReport = () => {
    setIsReportingMode(true);
    setShowRouteSheet(false);
    toast({
      title: 'Tap on the map',
      description: 'Select the obstacle location',
    });
  };

  const handleProfileChange = (newProfile: ProfileType) => {
    setProfile(newProfile);
    localStorage.setItem(ONBOARDING_KEY, newProfile);
    setShowProfileSelector(false);
    
    if (routes.length > 0) {
      const scoredRoutes: ScoredRoute[] = routes.map((route) => {
        const { score, adjustedDuration, obstacleCount } = scoreRoute(route, newProfile, obstacles);
        return { ...route, score, adjustedDuration, obstacleCount };
      }).sort((a, b) => a.score - b.score);

      setRoutes(scoredRoutes);
      setSelectedRouteIndex(0);
      drawRoutes(scoredRoutes, 0);

      // Update jam alert for Four-Wheeler mode
      if (newProfile === 'fourWheeler' && scoredRoutes.length > 0) {
        const jamRisk = detectJamRisk(scoredRoutes[0], obstacles);
        setJamAlert(jamRisk.hasJam ? jamRisk : null);
      } else {
        setJamAlert(null);
      }
    }
  };

  return (
    <div className="h-screen flex flex-col bg-background relative overflow-hidden">
      {/* Map - Takes full screen */}
      <div ref={mapContainer} className="absolute inset-0" />

      {/* Gradient overlay for search area */}
      <div className="absolute top-0 left-0 right-0 h-44 bg-gradient-to-b from-background/90 via-background/60 to-transparent pointer-events-none z-20" />

      {/* Search inputs - Collapsible */}
      <AnimatePresence>
        {showSearch && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-0 left-0 right-0 z-30 p-4 pt-safe space-y-2"
          >
            <div className="flex gap-2">
              <div className="flex-1">
                <SearchInput
                  placeholder="Starting point"
                  value={startQuery}
                  onChange={setStartQuery}
                  icon="start"
                  onSelect={(result: GeocodingResult) => setStartLocation(result.center)}
                  onUseCurrentLocation={handleUseCurrentLocation}
                />
              </div>
              <Button
                variant={isPinpointMode === 'start' ? 'default' : 'outline'}
                size="icon"
                onClick={() => setIsPinpointMode(isPinpointMode === 'start' ? null : 'start')}
                className="h-11 w-11 rounded-xl shrink-0 bg-card/95 backdrop-blur-sm border-border/50"
                title="Pin start on map"
              >
                <Crosshair className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <SearchInput
                  placeholder="Where to?"
                  value={endQuery}
                  onChange={setEndQuery}
                  icon="end"
                  onSelect={(result: GeocodingResult) => setEndLocation(result.center)}
                />
              </div>
              <Button
                variant={isPinpointMode === 'end' ? 'default' : 'outline'}
                size="icon"
                onClick={() => setIsPinpointMode(isPinpointMode === 'end' ? null : 'end')}
                className="h-11 w-11 rounded-xl shrink-0 bg-card/95 backdrop-blur-sm border-border/50"
                title="Pin destination on map"
              >
                <MapPin className="w-4 h-4" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pinpoint mode indicator */}
      <AnimatePresence>
        {isPinpointMode && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-32 left-4 right-4 z-30 bg-primary text-primary-foreground p-3 rounded-xl shadow-lg flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <Crosshair className="w-4 h-4" />
              <span className="text-sm font-medium">
                Tap map to set {isPinpointMode === 'start' ? 'starting point' : 'destination'}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsPinpointMode(null)}
              className="h-7 px-2 text-primary-foreground hover:bg-primary-foreground/20"
            >
              <X className="w-4 h-4" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Show search button when hidden */}
      {!showSearch && routes.length > 0 && (
        <motion.button
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={() => setShowSearch(true)}
          className="absolute top-4 left-4 right-4 z-30 bg-card/95 backdrop-blur-sm rounded-2xl border border-border/50 shadow-lg p-3 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-full bg-green-500">
              <Navigation className="w-3 h-3 text-primary-foreground" />
            </div>
            <span className="text-sm font-medium truncate">{startQuery || 'Start'}</span>
            <span className="text-muted-foreground">→</span>
            <span className="text-sm font-medium truncate">{endQuery || 'End'}</span>
          </div>
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        </motion.button>
      )}

      {/* Outside Kathmandu banner */}
      <AnimatePresence>
        {isOutsideKathmandu && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-36 left-4 right-4 z-30 bg-destructive text-destructive-foreground p-4 rounded-2xl shadow-lg"
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0" />
              <p className="text-sm font-medium">Available only in Kathmandu</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Traffic Jam Alert Banner (Four-Wheeler mode only) */}
      <AnimatePresence>
        {jamAlert && profile === 'fourWheeler' && !isNavigating && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`absolute ${isOutsideKathmandu ? 'top-52' : 'top-36'} left-4 right-4 z-30 p-4 rounded-2xl shadow-lg border ${
              jamAlert.severity === 'high' 
                ? 'bg-destructive/95 text-destructive-foreground border-destructive' 
                : jamAlert.severity === 'medium' 
                  ? 'bg-amber-500/95 text-white border-amber-600' 
                  : 'bg-yellow-400/95 text-yellow-900 border-yellow-500'
            }`}
          >
            <div className="flex items-start gap-3">
              <span className="text-xl flex-shrink-0 text-destructive">!</span>
              <div className="flex-1">
                <p className="text-sm font-bold">
                  Traffic jam ahead
                  {jamAlert.severity === 'high' && ' (Heavy)'}
                  {jamAlert.severity === 'medium' && ' (Moderate)'}
                </p>
                <p className="text-xs mt-0.5 opacity-90">
                  {jamAlert.distanceToJam > 0 
                    ? `~${jamAlert.distanceToJam}m ahead • ` 
                    : ''
                  }
                  {jamAlert.jamObstacles.length} obstacle{jamAlert.jamObstacles.length !== 1 ? 's' : ''} on route
                </p>
                {routes.length > 1 && jamAlert.severity !== 'low' && (
                  <p className="text-xs mt-1 opacity-75">
                    Alternate routes available below
                  </p>
                )}
              </div>
              <button
                onClick={() => setJamAlert(null)}
                className="p-1 rounded-full hover:bg-white/20 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Left side controls: Profile + Hospital toggle */}
      <div className="absolute bottom-24 left-4 z-30 flex flex-col gap-2">
        <Button
          variant={showHospitals ? 'default' : 'outline'}
          size="sm"
          onClick={() => setShowHospitals(!showHospitals)}
          className="rounded-xl shadow-lg bg-card/95 backdrop-blur-sm border-border/50 gap-2"
        >
          <Hospital className="w-4 h-4" />
          <span className="text-xs">{showHospitals ? 'Hide' : 'Show'} Hospitals</span>
        </Button>
        <ProfileSwitcher currentProfile={profile} onSwitch={() => setShowProfileSelector(true)} />
      </div>

      {/* Reporting mode indicator */}
      <AnimatePresence>
        {isReportingMode && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30"
          >
            <Button
              variant="destructive"
              onClick={() => {
                setIsReportingMode(false);
                setObstacleLocation(null);
              }}
              className="rounded-full shadow-lg"
            >
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation Mode UI */}
      <AnimatePresence>
        {isNavigating && routes.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="absolute bottom-0 left-0 right-0 z-40 bg-card border-t border-border rounded-t-3xl shadow-2xl"
          >
            <div className="p-4 space-y-3">
              {/* Current step */}
              <div className="bg-primary/10 rounded-2xl p-4">
                <p className="text-xs text-muted-foreground mb-1">
                  Step {currentStepIndex + 1} of {routes[selectedRouteIndex].legs[0].steps.length}
                </p>
                <p className="text-base font-medium text-foreground">
                  {routes[selectedRouteIndex].legs[0].steps[currentStepIndex]?.maneuver?.instruction || 'Follow the route'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {Math.round(routes[selectedRouteIndex].legs[0].steps[currentStepIndex]?.distance || 0)} m
                </p>
              </div>

              {/* Navigation controls */}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCurrentStepIndex(Math.max(0, currentStepIndex - 1))}
                  disabled={currentStepIndex === 0}
                  className="h-12 w-12 rounded-xl"
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>
                
                <Button
                  variant="destructive"
                  onClick={() => {
                    setIsNavigating(false);
                    setCurrentStepIndex(0);
                    toast({ title: 'Navigation ended' });
                  }}
                  className="flex-1 h-12 rounded-xl"
                >
                  <Square className="w-4 h-4 mr-2" />
                  End Navigation
                </Button>
                
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCurrentStepIndex(Math.min(routes[selectedRouteIndex].legs[0].steps.length - 1, currentStepIndex + 1))}
                  disabled={currentStepIndex === routes[selectedRouteIndex].legs[0].steps.length - 1}
                  className="h-12 w-12 rounded-xl"
                >
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick actions when route is shown */}
      {routes.length > 0 && !showRouteSheet && !isReportingMode && !isNavigating && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-6 left-4 right-4 z-30"
        >
          <Button
            onClick={() => setShowRouteSheet(true)}
            className="w-full h-14 rounded-2xl shadow-lg text-base font-semibold"
          >
            <Play className="w-5 h-5 mr-2" />
            View Routes
          </Button>
        </motion.div>
      )}

      {/* Route bottom sheet */}
      <BottomSheet
        isOpen={showRouteSheet && !isReportingMode}
        onClose={() => setShowRouteSheet(false)}
        title="Route Options"
      >
        {isLoading ? (
          <div className="space-y-3">
            <RouteCardSkeleton />
            <RouteCardSkeleton />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              {routes.map((route, index) => (
                <RouteCard
                  key={index}
                  route={route}
                  index={index}
                  isPrimary={index === 0}
                  adjustedDuration={route.adjustedDuration}
                  obstacleCount={route.obstacleCount}
                  isSelected={selectedRouteIndex === index}
                  onSelect={() => {
                    setSelectedRouteIndex(index);
                    drawRoutes(routes, index);
                  }}
                />
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button
                variant="outline"
                onClick={fetchRoutes}
                className="h-12 rounded-xl"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Re-route
              </Button>
              <Button
                variant="outline"
                onClick={handleStartObstacleReport}
                className="h-12 rounded-xl"
                disabled={isOutsideKathmandu}
              >
                <AlertTriangle className="w-4 h-4 mr-2" />
                Report
              </Button>
            </div>

            <Button 
              className="w-full h-14 rounded-2xl text-base font-semibold mt-2"
              onClick={() => {
                if (routes.length > 0) {
                  setIsNavigating(true);
                  setCurrentStepIndex(0);
                  setShowRouteSheet(false);
                  
                  // Fit map to selected route
                  const route = routes[selectedRouteIndex];
                  const coords = route.geometry.coordinates;
                  const bounds = coords.reduce(
                    (b, coord) => b.extend(coord as [number, number]),
                    new mapboxgl.LngLatBounds(coords[0] as [number, number], coords[0] as [number, number])
                  );
                  map.current?.fitBounds(bounds, { padding: { top: 100, bottom: 300, left: 40, right: 40 } });
                  
                  toast({ title: 'Navigation started', description: 'Follow the route on the map' });
                }
              }}
            >
              <Navigation className="w-5 h-5 mr-2" />
              Start Navigation
            </Button>
          </div>
        )}
      </BottomSheet>

      {/* Obstacle report sheet */}
      <BottomSheet
        isOpen={isReportingMode && obstacleLocation !== null}
        onClose={() => {
          setIsReportingMode(false);
          setObstacleLocation(null);
        }}
        title="Report Obstacle"
      >
        <ObstacleReportModal
          location={obstacleLocation}
          onClose={() => {
            setIsReportingMode(false);
            setObstacleLocation(null);
          }}
          onSuccess={() => {
            setObstacles(getObstacles());
            setIsReportingMode(false);
          }}
        />
      </BottomSheet>

      {/* Profile selector sheet */}
      <BottomSheet
        isOpen={showProfileSelector}
        onClose={() => setShowProfileSelector(false)}
        title="Switch Profile"
      >
        <div className="space-y-3">
          {(['ambulance', 'fourWheeler'] as ProfileType[]).map((p) => (
            <ProfileCard
              key={p}
              profile={p}
              selected={profile === p}
              onSelect={() => handleProfileChange(p)}
            />
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
