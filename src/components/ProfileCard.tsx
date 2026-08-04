import { motion } from 'framer-motion';
import { type ProfileType, getProfileInfo } from '@/utils/routeScoring';

interface ProfileCardProps {
  profile: ProfileType;
  selected: boolean;
  onSelect: () => void;
}

export function ProfileCard({ profile, selected, onSelect }: ProfileCardProps) {
  const info = getProfileInfo(profile);

  return (
    <motion.button
      onClick={onSelect}
      className={`
        w-full p-6 rounded-2xl border-2 text-left transition-all duration-200
        ${selected 
          ? 'border-primary bg-primary/5 shadow-lg' 
          : 'border-border bg-card hover:border-primary/30 hover:shadow-md'
        }
      `}
      whileTap={{ scale: 0.98 }}
    >
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-muted">
          <info.icon className="w-6 h-6 text-foreground" />
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-foreground">{info.name}</h3>
          <p className="text-sm text-muted-foreground mt-1">{info.description}</p>
        </div>
        <div 
          className={`
            w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all
            ${selected ? 'border-primary bg-primary' : 'border-muted-foreground'}
          `}
        >
          {selected && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-2.5 h-2.5 rounded-full bg-primary-foreground"
            />
          )}
        </div>
      </div>
    </motion.button>
  );
}
