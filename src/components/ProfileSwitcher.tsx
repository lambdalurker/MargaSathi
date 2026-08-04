import { motion } from 'framer-motion';
import { type ProfileType, getProfileInfo } from '@/utils/routeScoring';

interface ProfileSwitcherProps {
  currentProfile: ProfileType;
  onSwitch: () => void;
}

export function ProfileSwitcher({ currentProfile, onSwitch }: ProfileSwitcherProps) {
  const info = getProfileInfo(currentProfile);

  return (
    <motion.button
      onClick={onSwitch}
      className="glass px-4 py-2 rounded-full shadow-lg border border-border/50 flex items-center gap-2"
      whileTap={{ scale: 0.95 }}
    >
      <info.icon className="w-4 h-4 text-foreground" />
      <span className="text-sm font-medium text-foreground">{info.name}</span>
      <svg className="w-4 h-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </motion.button>
  );
}
