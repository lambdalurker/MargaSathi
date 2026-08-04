import { motion } from 'framer-motion';
import { Clock, Route as RouteIcon, AlertTriangle, Info } from 'lucide-react';
import { formatDuration, formatDistance, type RouteResult } from '@/services/mapbox';

interface RouteCardProps {
  route: RouteResult;
  index: number;
  isPrimary: boolean;
  adjustedDuration?: number;
  obstacleCount?: number;
  onSelect: () => void;
  isSelected: boolean;
  avoidanceReason?: string;
}

export function RouteCard({
  route,
  index,
  isPrimary,
  adjustedDuration,
  obstacleCount = 0,
  onSelect,
  isSelected,
  avoidanceReason,
}: RouteCardProps) {
  const displayDuration = adjustedDuration || route.duration;

  return (
    <motion.button
      onClick={onSelect}
      className={`
        w-full p-4 rounded-xl border-2 text-left transition-all
        ${isSelected 
          ? 'border-primary bg-primary/5' 
          : isPrimary 
            ? 'border-border bg-card shadow-sm' 
            : 'border-border/50 bg-muted/30'
        }
      `}
      whileTap={{ scale: 0.98 }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {isPrimary && (
            <div className="px-2 py-0.5 bg-primary text-primary-foreground text-xs font-medium rounded-full">
              Best
            </div>
          )}
          {!isPrimary && (
            <div className="px-2 py-0.5 bg-muted text-muted-foreground text-xs font-medium rounded-full">
              Alt {index}
            </div>
          )}
        </div>
        
        {obstacleCount > 0 && (
          <div className="flex items-center gap-1 text-destructive">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span className="text-xs font-medium">{obstacleCount} obstacle{obstacleCount > 1 ? 's' : ''}</span>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center gap-6">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-muted-foreground" />
          <span className="text-lg font-semibold text-foreground">{formatDuration(displayDuration)}</span>
        </div>
        <div className="flex items-center gap-2">
          <RouteIcon className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">{formatDistance(route.distance)}</span>
        </div>
      </div>
      
      {avoidanceReason && obstacleCount > 0 && (
        <div className="mt-3 flex items-start gap-2 p-2 bg-amber-50 rounded-lg border border-amber-200">
          <Info className="w-3.5 h-3.5 text-amber-600 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-amber-700 font-medium">{avoidanceReason}</p>
        </div>
      )}
    </motion.button>
  );
}

// Skeleton loader
export function RouteCardSkeleton() {
  return (
    <div className="w-full p-4 rounded-xl border-2 border-border bg-card animate-pulse-soft">
      <div className="flex items-center gap-3">
        <div className="w-12 h-5 bg-muted rounded-full" />
      </div>
      <div className="mt-3 flex items-center gap-6">
        <div className="w-20 h-6 bg-muted rounded" />
        <div className="w-16 h-5 bg-muted rounded" />
      </div>
    </div>
  );
}
