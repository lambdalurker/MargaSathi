import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Navigation, AlertTriangle, RefreshCw, Play, X, ChevronUp, MapPin, Crosshair, ChevronLeft, ChevronRight, Square, Hospital, Info, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SearchInput } from '@/components/SearchInput';
import { BottomSheet } from '@/components/BottomSheet';
import { RouteCard, RouteCardSkeleton } from '@/components/RouteCard';
import { ObstacleListPanel } from '@/components/ObstacleListPanel';
import {
  getDirections,
  getMapboxToken,
  type RouteResult,
  type GeocodingResult,
} from '@/services/mapbox';
import { getObstacles, getObstacleInfo, getObstacleIconSvg, getAvoidanceReason, removeObstacle, type Obstacle } from '@/services/obstacles';
import { KATHMANDU_CENTER, isWithinKathmandu, getDistance } from '@/utils/geofence';
import { scoreRoute, type ProfileType } from '@/utils/routeScoring';
import { toast } from '@/hooks/use-toast';
import { KATHMANDU_HOSPITALS } from '@/data/hospitals';

interface ScoredRoute extends RouteResult {
  score: number;
  adjustedDuration: number;
  obstacleCount: number;
}

export default function AmbulancePage() {
  const navigate = useNavigate();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const obstacleMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const hospitalMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const startMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const endMarkerRef = useRef<mapboxgl.Marker | null>(null);

  // State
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
  const [showRouteSheet, setShowRouteSheet] = useState(false);
  const [isPinpointMode, setIsPinpointMode] = useState<'start' | 'end' | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [showHospitals, setShowHospitals] = useState(true);
  const [showObstaclePanel, setShowObstaclePanel] = useState(false);
  const [routeObstacles, setRouteObstacles] = useState<Obstacle[]>([]);

  const profile: ProfileType = 'ambulance';

  // Get obstacles affecting a specific route
  const getRouteObstacles = useCallback((route: RouteResult) => {
    const affectedObstacles: Obstacle[] = [];
    
    route.geometry.coordinates.forEach(([lng, lat]) => {
      obstacles.forEach((obstacle) => {
        const dist = getDistance(lng, lat, obstacle.lng, obstacle.lat);
        const radiusKm = obstacle.radius / 1000;
        
        if (dist <= radiusKm && !affectedObstacles.find(o => o.id === obstacle.id)) {
          affectedObstacles.push(obstacle);
        }
      });
    });
    
    return affectedObstacles;
  }, [obstacles]);

  // Auto-detect location on load
  useEffect(() => {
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
  }, []);

  // Load obstacles with frequent refresh for real-time updates
  useEffect(() => {
    getObstacles().then(setObstacles);
    const interval = setInterval(() => {
      getObstacles().then(setObstacles);
    }, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, []);

  // Handle map click for pinpoint mode
  const handleMapClick = useCallback((e: mapboxgl.MapMouseEvent) => {
    const loc: [number, number] = [e.lngLat.lng, e.lngLat.lat];
    
    if (isPinpointMode && isWithinKathmandu(loc[0], loc[1])) {
      if (isPinpointMode === 'start') {
        setStartLocation(loc);
        setStartQuery('Pinned Location');
        setIsPinpointMode(null);
        toast({ title: 'Location set', description: 'Tap "Go" or set the other point' });
      } else if (isPinpointMode === 'end') {
        setEndLocation(loc);
        setEndQuery('Pinned Location');
        setIsPinpointMode(null);
        toast({ title: 'Location set', description: 'Tap "Go" or set the other point' });
      }
    } else if (isPinpointMode) {
      toast({ title: 'Outside Kathmandu', description: 'Please select a location within Kathmandu', variant: 'destructive' });
    }
  }, [isPinpointMode]);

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

  // Attach click handler
  useEffect(() => {
    if (!map.current) return;
    
    map.current.on('click', handleMapClick);
    return () => {
      map.current?.off('click', handleMapClick);
    };
  }, [handleMapClick]);

  // Handle cursor change for pinpoint mode
  useEffect(() => {
    if (map.current) {
      map.current.getCanvas().style.cursor = isPinpointMode ? 'crosshair' : '';
    }
  }, [isPinpointMode]);

  // Draw obstacles on map
  useEffect(() => {
    if (!map.current) return;

    obstacleMarkersRef.current.forEach((m) => m.remove());
    obstacleMarkersRef.current = [];

    obstacles.forEach((obstacle) => {
      const info = getObstacleInfo(obstacle.type);
      
      const el = document.createElement('div');
      el.className = 'obstacle-marker';
      el.innerHTML = `
        <div style="
          width: 32px;
          height: 32px;
          background: ${info.color};
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(0,0,0,0.4);
          border: 3px solid white;
          animation: pulse 2s infinite;
        ">${getObstacleIconSvg(obstacle.type)}</div>
      `;

      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(`
        <div style="padding: 8px; min-width: 140px;">
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
            <strong style="font-size: 14px; color: #1a1a1a;">${info.label}</strong>
          </div>
          <p style="font-size: 12px; color: #666; text-transform: capitalize;">Severity: ${obstacle.severity}</p>
          <p style="font-size: 11px; color: #999; margin-top: 4px;">Route will avoid this area</p>
        </div>
      `);

      const marker = new mapboxgl.Marker(el)
        .setLngLat([obstacle.lng, obstacle.lat])
        .setPopup(popup)
        .addTo(map.current!);
      
      obstacleMarkersRef.current.push(marker);
    });
  }, [obstacles]);

  // Draw hospital markers
  useEffect(() => {
    if (!map.current) return;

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

  // Draw start/end markers
  useEffect(() => {
    if (!map.current) return;

    if (startMarkerRef.current) {
      startMarkerRef.current.remove();
      startMarkerRef.current = null;
    }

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

    if (endMarkerRef.current) {
      endMarkerRef.current.remove();
      endMarkerRef.current = null;
    }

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
          'line-color': isSelected ? '#dc2626' : '#94a3b8',
          'line-width': isSelected ? 8 : 4,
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
  const fetchRoutes = useCallback(async (resetSelection = false) => {
    if (!startLocation || !endLocation) return;

    if (!isWithinKathmandu(startLocation[0], startLocation[1]) ||
        !isWithinKathmandu(endLocation[0], endLocation[1])) {
      setIsOutsideKathmandu(true);
      return;
    }

    setIsOutsideKathmandu(false);
    setIsLoading(true);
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
      
      // Only reset selection if explicitly requested (new route search)
      // or if current selection is out of bounds
      if (resetSelection) {
        setSelectedRouteIndex(0);
        drawRoutes(scoredRoutes, 0);
      } else {
        // Keep current selection if still valid
        const currentIndex = selectedRouteIndex < scoredRoutes.length ? selectedRouteIndex : 0;
        setSelectedRouteIndex(currentIndex);
        drawRoutes(scoredRoutes, currentIndex);
      }
    }

    setIsLoading(false);
  }, [startLocation, endLocation, obstacles, drawRoutes, isNavigating, selectedRouteIndex]);

  // Re-fetch when locations change (reset selection for new route)
  useEffect(() => {
    if (startLocation && endLocation) {
      fetchRoutes(true); // Reset selection for new start/end locations
    }
  }, [startLocation, endLocation]);

  // Update route obstacles when selected route changes
  useEffect(() => {
    if (routes.length > 0 && selectedRouteIndex < routes.length) {
      const obstaclesForRoute = getRouteObstacles(routes[selectedRouteIndex]);
      setRouteObstacles(obstaclesForRoute);
    }
  }, [selectedRouteIndex, routes, getRouteObstacles]);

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

  return (
    <div className="h-screen flex flex-col bg-background relative overflow-hidden">
      {/* Map */}
      <div ref={mapContainer} className="absolute inset-0" />

      {/* Gradient overlay */}
      <div className="absolute top-0 left-0 right-0 h-44 bg-gradient-to-b from-background/90 via-background/60 to-transparent pointer-events-none z-20" />

      {/* Header with back button */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute top-0 left-0 right-0 z-30 p-4 pt-safe"
      >
        <div className="flex items-center gap-2 mb-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate('/dashboard')}
            className="h-10 w-10 rounded-xl bg-card/95 backdrop-blur-sm border-border/50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex-1 bg-card/95 backdrop-blur-sm rounded-xl border border-border/50 px-3 py-2">
            <div className="flex items-center gap-2">
              <img src="/logo.png" alt="Logo" className="w-6 h-6 object-contain" />
              <span className="text-sm font-semibold text-foreground">Ambulance Mode</span>
            </div>
          </div>
          {obstacles.length > 0 && (
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                obstacles.forEach(obstacle => removeObstacle(obstacle.id));
                setObstacles([]);
                toast({
                  title: 'Obstacles cleared',
                  description: `Removed ${obstacles.length} obstacle${obstacles.length > 1 ? 's' : ''} from the map`,
                });
                if (startLocation && endLocation) {
                  fetchRoutes(false);
                }
              }}
              className="h-10 w-10 rounded-xl bg-card/95 backdrop-blur-sm border-border/50 hover:bg-red-50 hover:border-red-200 transition-colors"
              title="Clear all obstacles"
            >
              <Heart className="w-4 h-4 text-red-500 fill-red-500" />
            </Button>
          )}
        </div>

        {/* Search inputs */}
        <AnimatePresence>
          {showSearch && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-2"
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
                >
                  <MapPin className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Pinpoint mode indicator */}
      <AnimatePresence>
        {isPinpointMode && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-40 left-4 right-4 z-30 bg-primary text-primary-foreground p-3 rounded-xl shadow-lg flex items-center justify-between"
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
          className="absolute top-16 left-4 right-4 z-30 bg-card/95 backdrop-blur-sm rounded-2xl border border-border/50 shadow-lg p-3 flex items-center justify-between"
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

      {/* Obstacles count banner */}
      {obstacles.length > 0 && !isNavigating && (
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="absolute top-44 right-4 z-30"
        >
          <Card className="bg-destructive/10 border-destructive/20">
            <CardContent className="p-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              <span className="text-xs font-medium text-destructive">
                {obstacles.length} obstacle{obstacles.length !== 1 ? 's' : ''} reported
              </span>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Outside Kathmandu banner */}
      <AnimatePresence>
        {isOutsideKathmandu && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-52 left-4 right-4 z-30 bg-destructive text-destructive-foreground p-4 rounded-2xl shadow-lg"
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0" />
              <p className="text-sm font-medium">Available only in Kathmandu</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Left side controls */}
      <div className="absolute bottom-24 left-4 z-30 flex flex-col gap-2">
        <Button
          variant={showHospitals ? 'default' : 'outline'}
          size="sm"
          onClick={() => setShowHospitals(!showHospitals)}
          className={`rounded-xl shadow-lg backdrop-blur-sm border-border/50 gap-2 ${
            showHospitals 
              ? 'bg-primary text-primary-foreground hover:bg-primary/90' 
              : 'bg-card/95 text-foreground hover:bg-card'
          }`}
        >
          <Hospital className="w-4 h-4" />
          <span className="text-xs">{showHospitals ? 'Hide' : 'Show'} Hospitals</span>
        </Button>
        
        {obstacles.length > 0 && (
          <Button
            variant={showObstaclePanel ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowObstaclePanel(!showObstaclePanel)}
            className="rounded-xl shadow-lg bg-card/95 backdrop-blur-sm border-border/50 gap-2 relative"
          >
            <AlertTriangle className="w-4 h-4" />
            <span className="text-xs">Obstacles</span>
            {obstacles.length > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                {obstacles.length}
              </span>
            )}
          </Button>
        )}
      </div>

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

      {/* Action Buttons */}
      {!isNavigating && !showRouteSheet && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-6 left-4 right-4 z-30 flex flex-col gap-2"
        >
          {routes.length > 0 && (
            <Button
              onClick={() => setShowRouteSheet(true)}
              className="w-full h-14 rounded-2xl shadow-lg text-base font-semibold bg-destructive hover:bg-destructive/90"
            >
              <Play className="w-5 h-5 mr-2" />
              View Routes
            </Button>
          )}
        </motion.div>
      )}



      {/* Route bottom sheet */}
      <BottomSheet
        isOpen={showRouteSheet}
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
            {/* Info about obstacle avoidance */}
            {obstacles.length > 0 && (
              <Card className="bg-amber-500/10 border-amber-500/20">
                <CardContent className="p-3 flex items-start gap-2">
                  <Info className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <p className="text-xs text-foreground">
                    Routes are optimized to avoid {obstacles.length} reported obstacle{obstacles.length !== 1 ? 's' : ''}.
                  </p>
                </CardContent>
              </Card>
            )}

            <div className="space-y-2">
              {routes.map((route, index) => {
                const routeObstaclesForCard = getRouteObstacles(route);
                const avoidanceReason = getAvoidanceReason(routeObstaclesForCard);
                
                return (
                  <RouteCard
                    key={index}
                    route={route}
                    index={index}
                    isPrimary={index === 0}
                    adjustedDuration={route.adjustedDuration}
                    obstacleCount={route.obstacleCount}
                    isSelected={selectedRouteIndex === index}
                    avoidanceReason={avoidanceReason}
                    onSelect={() => {
                      setSelectedRouteIndex(index);
                      drawRoutes(routes, index);
                    }}
                  />
                );
              })}
            </div>

            <Button
              variant="outline"
              onClick={() => fetchRoutes(false)} // Keep current selection when refreshing
              className="w-full h-12 rounded-xl"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Re-route (check new obstacles)
            </Button>

            <Button 
              className="w-full h-14 rounded-2xl text-base font-semibold bg-destructive hover:bg-destructive/90"
              onClick={() => {
                if (routes.length > 0) {
                  setIsNavigating(true);
                  setCurrentStepIndex(0);
                  setShowRouteSheet(false);
                  
                  const route = routes[selectedRouteIndex];
                  const coords = route.geometry.coordinates;
                  const bounds = coords.reduce(
                    (b, coord) => b.extend(coord as [number, number]),
                    new mapboxgl.LngLatBounds(coords[0] as [number, number], coords[0] as [number, number])
                  );
                  map.current?.fitBounds(bounds, { padding: { top: 100, bottom: 300, left: 40, right: 40 } });
                  
                  toast({ title: 'Navigation started', description: 'Following safest route' });
                }
              }}
            >
              <Navigation className="w-5 h-5 mr-2" />
              Start Navigation
            </Button>
          </div>
        )}
      </BottomSheet>

      {/* Obstacle List Panel */}
      <ObstacleListPanel
        isOpen={showObstaclePanel}
        onClose={() => setShowObstaclePanel(false)}
        obstacles={obstacles}
        userLocation={startLocation}
        routeObstacles={routes.length > 0 ? routeObstacles : undefined}
        routeIndex={routes.length > 0 ? selectedRouteIndex : undefined}
      />
    </div>
  );
}
