import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { MapPin, Ambulance, Car, ArrowRight, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function RoleSelection() {
  const navigate = useNavigate();

  const roles = [
    {
      id: 'ambulance',
      icon: Ambulance,
      emoji: '',
      title: 'Ambulance',
      description: 'Smart navigation with real-time obstacle avoidance',
      detail: 'Get the fastest, safest routes that avoid all reported road issues',
      color: 'hsl(0, 84%, 60%)',
      path: '/ambulance',
    },
    {
      id: 'fourWheeler',
      icon: Car,
      emoji: '',
      title: 'Four-Wheeler',
      description: 'Report road conditions to help others',
      detail: 'Mark construction, traffic jams, roadblocks & floods',
      color: 'hsl(221, 83%, 53%)',
      path: '/four-wheeler',
    },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <motion.header 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex-shrink-0 pt-safe px-6 py-8 text-center"
      >
        <div className="inline-flex items-center justify-center w-32 h-32 rounded-2xl mb-4">
          <img src="/logo.png" alt="Margasathi Logo" className="w-28 h-28 object-contain" />
        </div>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">Margasathi</h1>
        <p className="text-muted-foreground mt-2">Smart routes for Kathmandu</p>
        <div className="mt-4">
          {!localStorage.getItem('token') ? (
            <Button variant="outline" onClick={() => navigate('/auth')}>Login / Sign Up</Button>
          ) : (
            <Button variant="outline" onClick={() => { localStorage.removeItem('token'); window.location.reload(); }}>Logout</Button>
          )}
        </div>
      </motion.header>

      {/* Collaborative message */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mx-6 mb-6 p-4 rounded-2xl bg-primary/5 border border-primary/10"
      >
        <div className="flex items-start gap-3">
          <Users className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-foreground">Collaborative Traffic System</p>
            <p className="text-xs text-muted-foreground mt-1">
              Four-wheelers report road conditions in real-time, helping ambulances find the fastest routes and save lives.
            </p>
          </div>
        </div>
      </motion.div>

      {/* Role selection */}
      <main className="flex-1 px-6 pb-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <h2 className="text-lg font-semibold text-foreground mb-4">Choose your role</h2>
          
          <div className="space-y-4">
            {roles.map((role, index) => (
              <motion.div
                key={role.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + index * 0.1 }}
              >
                <Card
                  className="cursor-pointer border-2 border-border hover:border-primary/50 transition-all hover:shadow-lg group"
                  onClick={() => navigate(role.path)}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start gap-4">
                      <div 
                        className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
                        style={{ background: `${role.color}15` }}
                      >
                        <role.icon className="w-7 h-7" style={{ color: role.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-semibold text-foreground mb-1 group-hover:text-primary transition-colors">
                          {role.title}
                        </h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {role.description}
                        </p>
                        <p className="text-xs text-muted-foreground/70 mt-2">
                          {role.detail}
                        </p>
                      </div>
                      <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0 mt-1" />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Info footer */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-8 text-center"
        >
          <p className="text-xs text-muted-foreground">
            Available only in Kathmandu city limits
          </p>
        </motion.div>
      </main>
    </div>
  );
}
