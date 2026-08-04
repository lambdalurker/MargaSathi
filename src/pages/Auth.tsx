import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('normal'); // 'normal' or 'ambulance'
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = isLogin ? '/api/login' : '/api/signup';
    
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, ...(isLogin ? {} : { role }) }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }
      
      if (!isLogin) {
        // After signup → switch to login, don't navigate
        toast({ title: 'Account created!', description: 'Please log in to continue.' });
        setEmail('');
        setPassword('');
        setIsLogin(true);
        return;
      }

      // After login → store token & role, go to dashboard
      localStorage.setItem('token', data.token);
      localStorage.setItem('role', data.user.role);
      toast({ title: 'Welcome back!', description: 'Logged in successfully.' });
      navigate('/dashboard');
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-center items-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md p-8 bg-card rounded-2xl shadow-lg border border-border"
      >
        <div className="flex justify-center mb-6">
          <img src="/logo.png" alt="Margasathi Logo" className="w-16 h-16 object-contain" />
        </div>
        <h2 className="text-2xl font-semibold mb-6 text-center">
          {isLogin ? 'Login to MargaSathi' : 'Create an Account'}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3 rounded-xl border bg-background text-foreground"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 rounded-xl border bg-background text-foreground"
              required
            />
          </div>
          
          {!isLogin && (
            <div className="space-y-2 pb-2">
              <label className="block text-sm font-medium mb-1">Register As:</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="role"
                    value="normal"
                    checked={role === 'normal'}
                    onChange={(e) => setRole(e.target.value)}
                    className="accent-primary"
                  />
                  <span>Normal User</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="role"
                    value="ambulance"
                    checked={role === 'ambulance'}
                    onChange={(e) => setRole(e.target.value)}
                    className="accent-primary"
                  />
                  <span>Ambulance Driver</span>
                </label>
              </div>
            </div>
          )}

          <Button type="submit" className="w-full rounded-xl py-6 text-lg">
            {isLogin ? 'Login' : 'Sign Up'}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {isLogin ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            onClick={() => setIsLogin(!isLogin)}
            className="text-primary font-medium hover:underline"
          >
            {isLogin ? 'Sign up' : 'Login'}
          </button>
        </p>
      </motion.div>
    </div>
  );
}
