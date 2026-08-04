import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Pencil, Trash2, CheckCircle2, AlertTriangle, X, Save, Map } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import {
  getMyObstacles,
  updateObstacle,
  removeObstacle,
  getObstacleInfo,
  type Obstacle,
  type ObstacleType,
  type ObstacleSeverity,
} from '@/services/obstacles';

const OBSTACLE_TYPES: ObstacleType[] = ['trafficJam', 'roadblock', 'construction', 'flood', 'other'];
const SEVERITIES: ObstacleSeverity[] = ['low', 'medium', 'high'];

const severityColors: Record<ObstacleSeverity, string> = {
  low: 'bg-green-100 text-green-700 border-green-300',
  medium: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  high: 'bg-red-100 text-red-700 border-red-300',
};

export default function MyReports() {
  const navigate = useNavigate();
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editType, setEditType] = useState<ObstacleType>('other');
  const [editSeverity, setEditSeverity] = useState<ObstacleSeverity>('low');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const data = await getMyObstacles();
    setObstacles(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const startEdit = (o: Obstacle) => {
    setEditingId(o.id);
    setEditType(o.type);
    setEditSeverity(o.severity);
  };

  const cancelEdit = () => setEditingId(null);

  const handleSave = async (id: string) => {
    setSaving(true);
    try {
      await updateObstacle(id, editType, editSeverity);
      toast({ title: 'Updated!', description: 'Your report has been updated.' });
      setEditingId(null);
      await load();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await removeObstacle(id);
      toast({ title: 'Deleted', description: 'Your report has been removed.' });
      setObstacles(prev => prev.filter(o => o.id !== id));
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setDeletingId(null);
    }
  };

  const timeAgo = (ts: number) => {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ago`;
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-3 px-4 py-4 border-b border-border"
      >
        <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')} className="rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-lg font-bold text-foreground">My Reports</h1>
          <p className="text-xs text-muted-foreground">Manage your road issue reports</p>
        </div>
      </motion.header>

      <main className="flex-1 px-4 py-4 space-y-3 max-w-xl mx-auto w-full">
        {loading ? (
          <div className="space-y-3 mt-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : obstacles.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center pt-20 gap-4 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center">
              <Map className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-lg font-semibold text-foreground">No reports yet</p>
            <p className="text-sm text-muted-foreground max-w-xs">
              When you report road issues, they'll appear here for you to manage.
            </p>
            <Button onClick={() => navigate('/four-wheeler')} className="rounded-xl mt-2">
              Report an Issue
            </Button>
          </motion.div>
        ) : (
          <AnimatePresence>
            {obstacles.map((o, i) => {
              const info = getObstacleInfo(o.type);
              const isEditing = editingId === o.id;
              const isDeleting = deletingId === o.id;

              return (
                <motion.div
                  key={o.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20, height: 0, marginBottom: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="border-2 border-border overflow-hidden">
                    <CardContent className="p-4">
                      {!isEditing ? (
                        /* ── View Mode ── */
                        <div className="flex items-start gap-3">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                            style={{ background: `${info.color}20`, border: `1px solid ${info.color}40` }}
                          >
                            <info.icon className="w-5 h-5" style={{ color: info.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-foreground text-sm">{info.label}</span>
                              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium capitalize ${severityColors[o.severity]}`}>
                                {o.severity}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {o.lat.toFixed(4)}, {o.lng.toFixed(4)} · {timeAgo(o.createdAt)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Expires in {Math.max(0, Math.floor((o.expiresAt - Date.now()) / 60000))} min
                            </p>
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-primary/10 hover:text-primary"
                              onClick={() => startEdit(o)}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-red-50 hover:text-red-500"
                              onClick={() => handleDelete(o.id)}
                              disabled={isDeleting}
                            >
                              {isDeleting
                                ? <span className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                                : <Trash2 className="w-4 h-4" />
                              }
                            </Button>
                          </div>
                        </div>
                      ) : (
                        /* ── Edit Mode ── */
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-foreground">Edit Report</span>
                            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={cancelEdit}>
                              <X className="w-4 h-4" />
                            </Button>
                          </div>

                          {/* Type */}
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-2">Issue Type</p>
                            <div className="grid grid-cols-3 gap-2">
                              {OBSTACLE_TYPES.map(t => {
                                const ti = getObstacleInfo(t);
                                return (
                                  <button
                                    key={t}
                                    onClick={() => setEditType(t)}
                                    className={`flex flex-col items-center gap-1 p-2 rounded-xl border-2 text-xs transition-all ${
                                      editType === t
                                        ? 'border-primary bg-primary/10 text-primary font-semibold'
                                        : 'border-border hover:border-primary/40'
                                    }`}
                                  >
                                    <ti.icon className="w-5 h-5" style={{ color: editType === t ? undefined : ti.color }} />
                                    <span className="leading-tight text-center">{ti.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Severity */}
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-2">Severity</p>
                            <div className="flex gap-2">
                              {SEVERITIES.map(s => (
                                <button
                                  key={s}
                                  onClick={() => setEditSeverity(s)}
                                  className={`flex-1 py-2 rounded-xl border-2 text-xs font-medium capitalize transition-all ${
                                    editSeverity === s
                                      ? severityColors[s] + ' border-current'
                                      : 'border-border hover:border-primary/40'
                                  }`}
                                >
                                  {s}
                                </button>
                              ))}
                            </div>
                          </div>

                          <Button
                            className="w-full rounded-xl h-10"
                            onClick={() => handleSave(o.id)}
                            disabled={saving}
                          >
                            {saving
                              ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                              : <Save className="w-4 h-4 mr-2" />
                            }
                            Save Changes
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}
