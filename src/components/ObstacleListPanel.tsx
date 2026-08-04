import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertTriangle, Clock, MapPin, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Obstacle, getObstacleInfo } from '@/services/obstacles';
import { getDistance } from '@/utils/geofence';

interface ObstacleListPanelProps {
  isOpen: boolean;
  onClose: () => void;
  obstacles: Obstacle[];
  userLocation?: [number, number] | null;
  routeObstacles?: Obstacle[];
  routeIndex?: number;
}


export function ObstacleListPanel({
  isOpen,
  onClose,
  obstacles,
  userLocation,
  routeObstacles,
  routeIndex,
}: ObstacleListPanelProps) {
  // Show route-specific obstacles if available, otherwise show all
  const displayObstacles = routeObstacles?.length ? routeObstacles : obstacles;

  const formatTimeRemaining = (expiresAt: number) => {
    const remaining = expiresAt - Date.now();
    const minutes = Math.floor(remaining / 60000);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    return `${minutes}m`;
  };

  const calculateDistance = (obstacle: Obstacle) => {
    if (!userLocation) return null;
    const dist = getDistance(
      userLocation[0],
      userLocation[1],
      obstacle.lng,
      obstacle.lat
    );
    const meters = Math.round(dist * 1000);
    if (meters < 1000) return `${meters}m`;
    return `${(meters / 1000).toFixed(1)}km`;
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'medium':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'low':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 md:hidden"
          />

          {/* Panel */}
          <motion.div
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col md:max-w-sm"
          >
            {/* Header */}
            <div className="flex-shrink-0 px-6 py-4 border-b border-gray-200 bg-white">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-xl font-bold text-gray-900">
                  Obstacles & Alerts
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onClose}
                  className="h-8 w-8 rounded-full hover:bg-gray-100"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
              
              {routeObstacles && routeIndex !== undefined ? (
                <p className="text-sm text-gray-500 font-medium">
                  Route {routeIndex + 1} • {displayObstacles.length} obstacle{displayObstacles.length !== 1 ? 's' : ''}
                </p>
              ) : (
                <p className="text-sm text-gray-500 font-medium">
                  {displayObstacles.length} active obstacle{displayObstacles.length !== 1 ? 's' : ''} in area
                </p>
              )}
            </div>

            {/* Obstacles List */}
            <div className="flex-1 overflow-y-auto px-4 py-4">
              {displayObstacles.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-12">
                  <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-8 h-8 text-green-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    All Clear!
                  </h3>
                  <p className="text-sm text-gray-500 text-center max-w-xs">
                    No obstacles detected {routeObstacles ? 'on this route' : 'in the area'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {displayObstacles.map((obstacle, index) => {
                    const info = getObstacleInfo(obstacle.type);
                    const distance = calculateDistance(obstacle);
                    const timeRemaining = formatTimeRemaining(obstacle.expiresAt);

                    return (
                      <motion.div
                        key={obstacle.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <Card className="border border-gray-200 hover:shadow-md transition-shadow duration-200">
                          <CardContent className="p-4">
                            <div className="flex items-start gap-3">
                              {/* Icon */}
                              <div
                                className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
                                style={{ backgroundColor: `${info.color}15` }}
                              >
                                <info.icon className="w-6 h-6" style={{ color: info.color }} />
                              </div>

                              {/* Content */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2 mb-2">
                                  <h3 className="text-base font-semibold text-gray-900">
                                    {info.label}
                                  </h3>
                                  <Badge
                                    variant="outline"
                                    className={`text-xs font-medium capitalize ${getSeverityColor(
                                      obstacle.severity
                                    )}`}
                                  >
                                    {obstacle.severity}
                                  </Badge>
                                </div>

                                {/* Details */}
                                <div className="space-y-1.5">
                                  {distance && (
                                    <div className="flex items-center gap-1.5 text-sm text-gray-600">
                                      <MapPin className="w-3.5 h-3.5 text-gray-400" />
                                      <span className="font-medium">{distance} away</span>
                                    </div>
                                  )}
                                  <div className="flex items-center gap-1.5 text-sm text-gray-600">
                                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                                    <span>Expires in {timeRemaining}</span>
                                  </div>
                                </div>

                                {/* Warning message */}
                                {obstacle.severity === 'high' && (
                                  <div className="mt-2 flex items-start gap-1.5 p-2 bg-red-50 rounded-lg border border-red-100">
                                    <AlertTriangle className="w-3.5 h-3.5 text-red-600 mt-0.5 flex-shrink-0" />
                                    <p className="text-xs text-red-700 font-medium">
                                      High-severity obstacle. Route will avoid this area.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer info */}
            {displayObstacles.length > 0 && (
              <div className="flex-shrink-0 px-6 py-4 border-t border-gray-200 bg-gray-50">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-gray-600">
                    Routes are automatically optimized to avoid obstacles. High-severity obstacles
                    have greater impact on route selection.
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
