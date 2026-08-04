import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Navigation, Ambulance, Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type ProfileType, migrateProfile } from '@/utils/routeScoring';

const ONBOARDING_KEY = 'margasathi_profile';

export default function Onboarding() {
  const navigate = useNavigate();
  const [selectedProfile, setSelectedProfile] = useState<ProfileType | null>(null);

  // Check if user has already completed onboarding, migrate old profiles
  useEffect(() => {
    const saved = localStorage.getItem(ONBOARDING_KEY);
    if (saved) {
      // Migrate old profiles (delivery, commuter) to fourWheeler
      const migratedProfile = migrateProfile(saved);
      if (migratedProfile !== saved) {
        localStorage.setItem(ONBOARDING_KEY, migratedProfile);
      }
      navigate('/map', { replace: true });
    }
  }, [navigate]);

  const handleContinue = () => {
    if (selectedProfile) {
      localStorage.setItem(ONBOARDING_KEY, selectedProfile);
      navigate('/map');
    }
  };

  const profiles = [
    {
      type: 'ambulance' as ProfileType,
      icon: Ambulance,
      title: 'Emergency',
      subtitle: 'Fastest routes, avoid obstacles',
      gradient: 'from-red-50 to-red-100',
      accentColor: 'bg-red-500',
    },
    {
      type: 'fourWheeler' as ProfileType,
      icon: Car,
      title: 'Personal',
      subtitle: 'Balanced routes for daily use',
      gradient: 'from-blue-50 to-blue-100',
      accentColor: 'bg-blue-500',
    },
  ];

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center px-6 py-12">
      {/* Logo */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="mb-16"
      >
        <div className="w-32 h-32 rounded-3xl bg-white flex items-center justify-center shadow-2xl border-4 border-gray-100">
          <img src="/logo.png" alt="Margasathi Logo" className="w-28 h-28 object-contain" />
        </div>
      </motion.div>

      {/* Title */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="text-center mb-4"
      >
        <h1 className="text-5xl font-extrabold text-gray-900 tracking-tight mb-3">Margasathi</h1>
        <p className="text-lg text-gray-500 font-medium">Smart routes for Kathmandu</p>
      </motion.div>

      {/* Profile Selection */}
      <motion.div
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md mt-16 space-y-4"
      >
        {profiles.map((profile, index) => {
          const Icon = profile.icon;
          return (
            <motion.button
              key={profile.type}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.3 + index * 0.1, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => setSelectedProfile(profile.type)}
              className={`w-full p-6 rounded-3xl transition-all duration-300 ease-out ${
                selectedProfile === profile.type
                  ? 'bg-gray-900 shadow-2xl scale-[1.02]'
                  : 'bg-white border-2 border-gray-200 hover:border-gray-300 hover:shadow-lg'
              }`}
            >
              <div className="flex items-center gap-5">
                {/* Icon */}
                <div
                  className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                    selectedProfile === profile.type
                      ? 'bg-white shadow-lg'
                      : `bg-gradient-to-br ${profile.gradient}`
                  }`}
                >
                  <Icon 
                    className={`w-8 h-8 transition-colors duration-300 ${
                      selectedProfile === profile.type
                        ? 'text-gray-900'
                        : profile.type === 'ambulance' ? 'text-red-600' : 'text-blue-600'
                    }`}
                    strokeWidth={2}
                  />
                </div>
              
              {/* Text */}
              <div className="flex-1 text-left">
                <h3
                  className={`text-xl font-bold mb-1 transition-colors duration-300 ${
                    selectedProfile === profile.type ? 'text-white' : 'text-gray-900'
                  }`}
                >
                  {profile.title}
                </h3>
                <p
                  className={`text-sm font-medium transition-colors duration-300 ${
                    selectedProfile === profile.type ? 'text-gray-300' : 'text-gray-500'
                  }`}
                >
                  {profile.subtitle}
                </p>
              </div>

              {/* Selection indicator */}
              <div
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                  selectedProfile === profile.type
                    ? 'border-white bg-white'
                    : 'border-gray-300'
                }`}
              >
                {selectedProfile === profile.type && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="w-3 h-3 rounded-full bg-gray-900"
                  />
                )}
              </div>
            </div>
          </motion.button>
        );
        })}
      </motion.div>

      {/* Continue Button */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md mt-12"
      >
        <Button
          onClick={handleContinue}
          disabled={!selectedProfile}
          className="w-full h-14 rounded-full text-base font-bold shadow-xl bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 disabled:from-gray-200 disabled:to-gray-300 disabled:text-gray-400 transition-all duration-300"
        >
          Get Started
          <ArrowRight className="w-5 h-5 ml-2" />
        </Button>
      </motion.div>

      {/* Footer */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.7 }}
        className="text-sm text-gray-400 mt-12 text-center font-medium"
      >
        Navigate with confidence
      </motion.p>
    </div>
  );
}
