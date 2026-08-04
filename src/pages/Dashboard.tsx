import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, AlertTriangle, Navigation, LogOut, Map, ClipboardList, Ambulance, Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function Dashboard() {
  const navigate = useNavigate();
  const role = localStorage.getItem('role') ?? 'normal';
  const isAmbulance = role === 'ambulance';

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    navigate('/auth');
  };

  const portalPath = isAmbulance ? '/ambulance' : '/four-wheeler';

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between px-6 py-5 border-b border-border"
      >
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Margasathi" className="w-10 h-10 object-contain" />
          <div>
            <h1 className="text-lg font-bold text-foreground leading-tight">MargaSathi</h1>
            <p className="text-xs text-muted-foreground">Kathmandu Smart Navigation</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-2 text-muted-foreground">
          <LogOut className="w-4 h-4" />
          Logout
        </Button>
      </motion.header>

      {/* Welcome */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="px-6 pt-8 pb-4"
      >
        <div
          className="rounded-2xl p-5 flex items-center gap-4"
          style={{
            background: isAmbulance
              ? 'linear-gradient(135deg, hsl(0 84% 60% / 0.12), hsl(0 84% 60% / 0.04))'
              : 'linear-gradient(135deg, hsl(221 83% 53% / 0.12), hsl(221 83% 53% / 0.04))',
            border: isAmbulance ? '1px solid hsl(0 84% 60% / 0.2)' : '1px solid hsl(221 83% 53% / 0.2)',
          }}
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              background: isAmbulance ? 'hsl(0 84% 60% / 0.15)' : 'hsl(221 83% 53% / 0.15)',
            }}
          >
            {isAmbulance
              ? <Ambulance className="w-7 h-7 text-red-500" />
              : <Car className="w-7 h-7 text-blue-500" />
            }
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
              {isAmbulance ? 'Ambulance Driver Portal' : 'Normal User Portal'}
            </p>
            <h2 className="text-xl font-bold text-foreground mt-0.5">
              {isAmbulance ? 'Emergency Navigation' : 'Road Reporting'}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {isAmbulance
                ? 'Find fastest routes & view live obstacle maps'
                : 'Help the community by reporting road conditions'}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Action Cards */}
      <main className="flex-1 px-6 py-2 space-y-3">
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1"
        >
          What would you like to do?
        </motion.p>

        {/* Report Road Issue — normal users only */}
        {!isAmbulance && (
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.25 }}
          >
            <Card
              className="cursor-pointer border-2 border-border hover:border-orange-400 hover:shadow-lg transition-all group"
              onClick={() => navigate(portalPath, { state: { openReporting: true } })}
            >
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-orange-500/10 flex items-center justify-center shrink-0 group-hover:bg-orange-500/20 transition-colors">
                  <AlertTriangle className="w-6 h-6 text-orange-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-foreground group-hover:text-orange-500 transition-colors">
                    Report Road Issue
                  </h3>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    Mark obstacles, floods, construction or traffic jams on the map
                  </p>
                </div>
                <MapPin className="w-5 h-5 text-muted-foreground group-hover:text-orange-500 transition-colors shrink-0" />
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Open Map — normal users only */}
        {!isAmbulance && (
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.32 }}
          >
            <Card
              className="cursor-pointer border-2 border-border hover:border-primary hover:shadow-lg transition-all group"
              onClick={() => navigate(portalPath)}
            >
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/20 transition-colors">
                  <Map className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                    Open Live Map
                  </h3>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    View active reports and obstacles across Kathmandu
                  </p>
                </div>
                <MapPin className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* My Reports — normal users only */}
        {!isAmbulance && (
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.39 }}
          >
            <Card
              className="cursor-pointer border-2 border-border hover:border-violet-500 hover:shadow-lg transition-all group"
              onClick={() => navigate('/my-reports')}
            >
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-violet-500/10 flex items-center justify-center shrink-0 group-hover:bg-violet-500/20 transition-colors">
                  <ClipboardList className="w-6 h-6 text-violet-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-foreground group-hover:text-violet-500 transition-colors">
                    My Reports
                  </h3>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    View, edit or delete the road issues you've reported
                  </p>
                </div>
                <MapPin className="w-5 h-5 text-muted-foreground group-hover:text-violet-500 transition-colors shrink-0" />
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Navigate Route — ambulance only */}
        {isAmbulance && (
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.25 }}
          >
            <Card
              className="cursor-pointer border-2 border-border hover:border-red-500 hover:shadow-lg transition-all group"
              onClick={() => navigate('/ambulance', { state: { openNavigation: true } })}
            >
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center shrink-0 group-hover:bg-red-500/20 transition-colors">
                  <Navigation className="w-6 h-6 text-red-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-foreground group-hover:text-red-500 transition-colors">
                    Navigate Route
                  </h3>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    Find the safest, fastest route to your destination — obstacle-aware
                  </p>
                </div>
                <MapPin className="w-5 h-5 text-muted-foreground group-hover:text-red-500 transition-colors shrink-0" />
              </CardContent>
            </Card>
          </motion.div>
        )}
      </main>

      {/* Footer hint */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="text-center text-xs text-muted-foreground py-6 px-6"
      >
        Available only within Kathmandu city limits
      </motion.p>
    </div>
  );
}
