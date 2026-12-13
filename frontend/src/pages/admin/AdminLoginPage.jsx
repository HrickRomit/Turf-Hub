import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  ShieldAlert,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function AdminLoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const destination =
    location.state?.from && location.state.from.startsWith('/admin') && location.state.from !== '/admin/login'
      ? location.state.from
      : '/admin/dashboard';

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      navigate(destination, { replace: true });
    }
  }, [user, navigate, destination]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Enter administrator username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const signedIn = await login({ email: username.trim(), password });
      if (signedIn?.role !== 'ADMIN') {
        setError('Access denied. This account does not have Platform Administrator privileges.');
        return;
      }
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid administrator credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#040806] text-slate-100 flex flex-col items-center justify-center p-4 relative overflow-hidden selection:bg-emerald-500 selection:text-slate-950">
      {/* Subtle radial emerald glow */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[560px] h-[560px] rounded-full bg-emerald-500/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md space-y-5">
        {/* Top brand bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400 font-black">
              ⚡
            </div>
            <span className="text-xl font-black tracking-tight text-white font-display">
              Turf<span className="text-emerald-400">Hub</span>
            </span>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
              Admin Portal
            </span>
          </div>
          <Link
            to="/"
            className="text-xs text-slate-400 hover:text-emerald-400 flex items-center gap-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Website
          </Link>
        </div>

        {/* Auth Card */}
        <section className="rounded-3xl bg-[#07130F] border border-emerald-500/25 p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black text-white font-display tracking-tight">
              Platform Admin Sign In
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Restricted operational console for TurfHub Dhaka venue moderation, user governance, and live platform telemetry.
            </p>
          </div>

          {user && user.role !== 'ADMIN' && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                Currently signed in as <span className="font-bold">{user.fullName}</span> (
                <span className="font-mono">{user.role}</span>). Sign in below with an administrator account to switch sessions.
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-username" className="block text-xs font-semibold text-slate-300">
                Admin Username
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter admin username"
                  className="w-full rounded-xl border border-white/10 bg-[#040B08] pl-10 pr-4 py-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-white/10 bg-[#040B08] pl-10 pr-12 py-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 px-3.5 text-slate-400 hover:text-emerald-300"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shadow-[0_0_25px_rgba(16,185,129,0.25)]"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Enter Admin Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-500 font-mono">
            <span>RBAC Protected • JWT Dual-Token</span>
            <span>Dhaka Operations</span>
          </div>
        </section>
      </div>
    </main>
  );
}
