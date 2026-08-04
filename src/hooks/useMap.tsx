import { useState, useEffect, useRef, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { getMapboxToken } from '@/services/mapbox';
import { getObstacles, getObstacleInfo, getObstacleIconSvg, type Obstacle } from '@/services/obstacles';
import { KATHMANDU_CENTER, isWithinKathmandu } from '@/utils/geofence';
import { KATHMANDU_HOSPITALS } from '@/data/hospitals';
import { toast } from '@/hooks/use-toast';

interface UseMapOptions {
  showHospitals?: boolean;
  showObstacles?: boolean;
  onMapClick?: (lngLat: [number, number]) => void;
}

export function useMap(options: UseMapOptions = {}) {
  const { showHospitals = false, showObstacles = true, onMapClick } = options;
  
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const obstacleMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const hospitalMarkersRef = useRef<mapboxgl.Marker[]>([]);
  
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [isMapReady, setIsMapReady] = useState(false);

  // Load obstacles
  useEffect(() => {
    getObstacles().then(setObstacles);
    const interval = setInterval(() => {
      getObstacles().then(setObstacles);
    }, 5000); // Refresh every 5 seconds for real-time updates
    return () => clearInterval(interval);
  }, []);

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

      // 3D buildings layer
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

      // Atmosphere / fog
      m.setFog({
        color: 'rgb(186, 210, 235)',
        'high-color': 'rgb(36, 92, 223)',
        'horizon-blend': 0.02,
        'space-color': 'rgb(11, 11, 25)',
        'star-intensity': 0.6,
      });

      setIsMapReady(true);
    });

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Handle map click
  useEffect(() => {
    if (!map.current || !onMapClick) return;
    
    const handleClick = (e: mapboxgl.MapMouseEvent) => {
      onMapClick([e.lngLat.lng, e.lngLat.lat]);
    };
    
    map.current.on('click', handleClick);
    return () => {
      map.current?.off('click', handleClick);
    };
  }, [onMapClick]);

  // Draw obstacles on map
  useEffect(() => {
    if (!map.current || !showObstacles) return;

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
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          border: 2px solid white;
        ">${getObstacleIconSvg(obstacle.type)}</div>
      `;

      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(`
        <div style="padding: 8px; min-width: 120px;">
          <strong style="font-size: 14px; color: #1a1a1a;">${info.label}</strong>
          <p style="font-size: 12px; color: #666; margin-top: 4px; text-transform: capitalize;">Severity: ${obstacle.severity}</p>
        </div>
      `);

      const marker = new mapboxgl.Marker(el)
        .setLngLat([obstacle.lng, obstacle.lat])
        .setPopup(popup)
        .addTo(map.current!);
      
      obstacleMarkersRef.current.push(marker);
    });
  }, [obstacles, showObstacles]);

  // Draw hospital markers on map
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

  const refreshObstacles = useCallback(() => {
    getObstacles().then(setObstacles);
  }, []);

  const setCursor = useCallback((cursor: string) => {
    if (map.current) {
      map.current.getCanvas().style.cursor = cursor;
    }
  }, []);

  return {
    mapContainer,
    map,
    obstacles,
    isMapReady,
    refreshObstacles,
    setCursor,
    isWithinKathmandu,
  };
}
