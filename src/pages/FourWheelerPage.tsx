import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import mapboxgl from 'mapbox-gl';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, AlertTriangle, MapPin, CheckCircle2, X, Info, Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { BottomSheet } from '@/components/BottomSheet';
import { ObstacleReportModal } from '@/components/ObstacleReportModal';
import { useMap } from '@/hooks/useMap';
import { getObstacleInfo, type ObstacleType } from '@/services/obstacles';
import { isWithinKathmandu } from '@/utils/geofence';
import { toast } from '@/hooks/use-toast';

export default function FourWheelerPage() {
  const navigate = useNavigate();
  const [isReportingMode, setIsReportingMode] = useState(false);
  const [obstacleLocation, setObstacleLocation] = useState<[number, number] | null>(null);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);

  const handleMapClick = useCallback((lngLat: [number, number]) => {
    if (isReportingMode) {
      if (isWithinKathmandu(lngLat[0], lngLat[1])) {
        setObstacleLocation(lngLat);
      } else {
        toast({
          title: 'Outside Kathmandu',
          description: 'Please select a location within Kathmandu',
          variant: 'destructive',
        });
      }
    }
  }, [isReportingMode]);

  const { mapContainer, obstacles, refreshObstacles, setCursor } = useMap({
    showObstacles: true,
    showHospitals: false,
    onMapClick: handleMapClick,
  });

  // Update cursor based on mode
  useEffect(() => {
    setCursor(isReportingMode ? 'crosshair' : '');
  }, [isReportingMode, setCursor]);

  const handleStartReport = () => {
    setIsReportingMode(true);
    toast({
      title: 'Tap on the map',
      description: 'Select where the obstacle is located',
    });
  };

  const handleCancelReport = () => {
    setIsReportingMode(false);
    setObstacleLocation(null);
  };

  const handleReportSuccess = () => {
    refreshObstacles();
    setIsReportingMode(false);
    setObstacleLocation(null);
    setShowSuccessMessage(true);
    setTimeout(() => setShowSuccessMessage(false), 3000);
  };

  const obstacleTypes = (['trafficJam', 'roadblock', 'construction', 'flood', 'other'] as const).map(type => ({
    type,
    count: obstacles.filter(o => o.type === type).length,
  })).filter(o => o.count > 0);

  return (
    <div className="h-screen flex flex-col bg-background relative overflow-hidden">
      {/* Map */}
      <div ref={mapContainer} className="absolute inset-0" />

      {/* Gradient overlay */}
      <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-background/90 via-background/60 to-transparent pointer-events-none z-20" />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute top-0 left-0 right-0 z-30 p-4 pt-safe"
      >
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate('/dashboard')}
            className="h-11 w-11 rounded-xl bg-card/95 backdrop-blur-sm border-border/50"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1 bg-card/95 backdrop-blur-sm rounded-xl border border-border/50 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Car className="w-5 h-5 text-foreground" />
              <div>
                <h1 className="text-sm font-semibold text-foreground">Four-Wheeler Mode</h1>
                <p className="text-xs text-muted-foreground">Report road conditions</p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Info banner */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="absolute top-24 left-4 right-4 z-30"
      >
        <Card className="bg-primary/10 border-primary/20">
          <CardContent className="p-3 flex items-start gap-3">
            <Info className="w-4 h-4 text-primary mt-0.5 shrink-0" />
            <p className="text-xs text-foreground leading-relaxed">
              Your reports help ambulances find the fastest routes. Tap the report button to mark obstacles on the map.
            </p>
          </CardContent>
        </Card>
      </motion.div>

      {/* Success message */}
      <AnimatePresence>
        {showSuccessMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-40 left-4 right-4 z-30"
          >
            <Card className="bg-green-500/95 border-green-600">
              <CardContent className="p-3 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
                <div>
                  <p className="text-sm font-medium text-white">Report submitted!</p>
                  <p className="text-xs text-white/80">Thank you for helping ambulances navigate safely.</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reporting mode indicator */}
      <AnimatePresence>
        {isReportingMode && !obstacleLocation && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-40 left-4 right-4 z-30"
          >
            <Card className="bg-primary border-primary">
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary-foreground" />
                  <span className="text-sm font-medium text-primary-foreground">
                    Tap the map to mark obstacle location
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCancelReport}
                  className="h-7 px-2 text-primary-foreground hover:bg-primary-foreground/20"
                >
                  <X className="w-4 h-4" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active obstacles summary */}
      {obstacleTypes.length > 0 && !isReportingMode && (
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="absolute bottom-28 left-4 z-30"
        >
          <Card className="bg-card/95 backdrop-blur-sm border-border/50">
            <CardContent className="p-3">
              <p className="text-xs text-muted-foreground mb-2">Active Reports</p>
              <div className="flex flex-wrap gap-2">
                {obstacleTypes.map(({ type, count }) => {
                  const info = getObstacleInfo(type);
                  return (
                    <div
                      key={type}
                      className="flex items-center gap-1.5 text-xs bg-muted/50 rounded-full px-2 py-1"
                    >
                      <info.icon className="w-3.5 h-3.5" style={{ color: info.color }} />
                      <span className="text-foreground font-medium">{count}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Report button */}
      {!isReportingMode && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-6 left-4 right-4 z-30"
        >
          <Button
            onClick={handleStartReport}
            className="w-full h-14 rounded-2xl shadow-lg text-base font-semibold"
          >
            <AlertTriangle className="w-5 h-5 mr-2" />
            Report Road Issue
          </Button>
        </motion.div>
      )}

      {/* Cancel button when in reporting mode */}
      {isReportingMode && !obstacleLocation && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-6 left-4 right-4 z-30"
        >
          <Button
            variant="outline"
            onClick={handleCancelReport}
            className="w-full h-14 rounded-2xl shadow-lg text-base font-semibold bg-card/95 backdrop-blur-sm"
          >
            <X className="w-5 h-5 mr-2" />
            Cancel
          </Button>
        </motion.div>
      )}

      {/* Obstacle report sheet */}
      <BottomSheet
        isOpen={isReportingMode && obstacleLocation !== null}
        onClose={handleCancelReport}
        title="Report Obstacle"
      >
        <ObstacleReportModal
          location={obstacleLocation}
          onClose={handleCancelReport}
          onSuccess={handleReportSuccess}
        />
      </BottomSheet>
    </div>
  );
}
