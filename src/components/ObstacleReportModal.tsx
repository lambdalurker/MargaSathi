import { useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type ObstacleType, type ObstacleSeverity, getObstacleInfo, addObstacle } from '@/services/obstacles';
import { toast } from '@/hooks/use-toast';
interface ObstacleReportModalProps {
  location: [number, number] | null;
  onClose: () => void;
  onSuccess: () => void;
}

const obstacleTypes: ObstacleType[] = ['trafficJam', 'roadblock', 'construction', 'flood', 'other'];
const severities: { value: ObstacleSeverity; label: string; color: string }[] = [
  { value: 'low', label: 'Low', color: 'bg-green-500' },
  { value: 'medium', label: 'Medium', color: 'bg-yellow-500' },
  { value: 'high', label: 'High', color: 'bg-red-500' },
];

export function ObstacleReportModal({ location, onClose, onSuccess }: ObstacleReportModalProps) {
  const [type, setType] = useState<ObstacleType | null>(null);
  const [severity, setSeverity] = useState<ObstacleSeverity>('medium');

  const handleSubmit = async () => {
    if (!location || !type) return;

    try {
      await addObstacle(type, severity, location[1], location[0]);
      toast({
        title: 'Obstacle reported',
        description: `${getObstacleInfo(type).label} marked on map. Expires in 60 minutes.`,
      });
      onSuccess();
      onClose();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to report obstacle. Are you logged in?',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Location indicator */}
      <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-xl">
        <MapPin className="w-5 h-5 text-primary" />
        <div className="flex-1">
          <p className="text-sm font-medium text-foreground">Selected Location</p>
          <p className="text-xs text-muted-foreground">
            {location ? `${location[1].toFixed(5)}, ${location[0].toFixed(5)}` : 'Tap on map to select'}
          </p>
        </div>
      </div>

      {/* Type selection */}
      <div>
        <label className="text-sm font-medium text-foreground mb-3 block">Obstacle Type</label>
        <div className="grid grid-cols-3 gap-2">
          {obstacleTypes.map((t) => {
            const info = getObstacleInfo(t);
            return (
              <button
                key={t}
                onClick={() => setType(t)}
                className={`
                  p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1
                  ${type === t 
                    ? 'border-primary bg-primary/5' 
                    : 'border-border hover:border-primary/30'
                  }
                `}
              >
                <info.icon className="w-6 h-6" style={{ color: info.color }} />
                <span className="text-xs font-medium text-foreground">{info.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Severity selection */}
      <div>
        <label className="text-sm font-medium text-foreground mb-3 block">Severity</label>
        <div className="flex gap-2">
          {severities.map((s) => (
            <button
              key={s.value}
              onClick={() => setSeverity(s.value)}
              className={`
                flex-1 py-3 rounded-xl border-2 transition-all flex items-center justify-center gap-2
                ${severity === s.value 
                  ? 'border-primary bg-primary/5' 
                  : 'border-border hover:border-primary/30'
                }
              `}
            >
              <div className={`w-3 h-3 rounded-full ${s.color}`} />
              <span className="text-sm font-medium text-foreground">{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Submit button */}
      <Button
        onClick={handleSubmit}
        disabled={!location || !type}
        className="w-full h-12 rounded-xl text-base font-medium"
      >
        <AlertTriangle className="w-4 h-4 mr-2" />
        Report Obstacle
      </Button>

      <p className="text-xs text-center text-muted-foreground">
        Obstacles auto-expire after 60 minutes
      </p>
    </div>
  );
}
