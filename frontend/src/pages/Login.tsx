import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Link } from 'react-router-dom';
import { KeyRound, Mail } from 'lucide-react';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      await login({ email, password });
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-screen flex items-center justify-center relative overflow-hidden bg-[#030014]">
      {/* Background Orbs */}
      <div className="glow-orb glow-orb-primary"></div>
      <div className="glow-orb glow-orb-secondary"></div>

      <div className="z-10 w-full max-w-md p-8 glass-panel rounded-2xl border border-slate-800/80 shadow-2xl space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-2xl mx-auto shadow-lg shadow-violet-500/20">
            🧠
          </div>
          <h2 className="text-xl font-bold text-slate-100">Welcome back to OmniMind</h2>
          <p className="text-xs text-slate-400">Enter your credentials to access the AI Operating System</p>
        </div>

        {error && (
          <div className="bg-red-950/20 border border-red-900/30 text-red-400 text-xs p-3 rounded-lg text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-400">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4.5 w-4.5 text-slate-500" />
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full glass-input pl-10 pr-4 py-2.5 rounded-lg text-sm text-slate-200 placeholder-slate-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-400">Password</label>
              <a href="#" className="text-[10px] text-violet-400 hover:text-violet-300">
                Forgot password?
              </a>
            </div>
            <div className="relative">
              <KeyRound className="absolute left-3 top-3 h-4.5 w-4.5 text-slate-500" />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full glass-input pl-10 pr-4 py-2.5 rounded-lg text-sm text-slate-200 placeholder-slate-600"
              />
            </div>
          </div>

          <Button type="submit" className="w-full py-3" isLoading={isSubmitting}>
            Sign In
          </Button>
        </form>

        {/* OAuth Dividers */}
        <div className="relative flex py-2 items-center">
          <div className="flex-grow border-t border-slate-800"></div>
          <span className="flex-shrink mx-4 text-[10px] text-slate-500 uppercase font-mono tracking-wider">
            or continue with
          </span>
          <div className="flex-grow border-t border-slate-800"></div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <button className="flex items-center justify-center gap-2 py-2 px-4 glass-panel hover:glass-panel-active rounded-lg text-slate-300 font-medium transition-colors">
            Google
          </button>
          <button className="flex items-center justify-center gap-2 py-2 px-4 glass-panel hover:glass-panel-active rounded-lg text-slate-300 font-medium transition-colors">
            GitHub
          </button>
        </div>

        <div className="text-center text-xs text-slate-400 pt-2">
          New to the workspace?{' '}
          <Link to="/register" className="text-violet-400 hover:text-violet-300 font-medium">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
};
