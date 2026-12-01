import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Trophy,
  User,
  Building2,
} from 'lucide-react';
import stadiumBg from '../../assets/stadium-bg.jpg';
import { useAuth } from '../../context/AuthContext';

const inputClass =
  'w-full rounded-xl border border-white/10 bg-[#07110c] px-4 py-3 text-sm text-white placeholder:text-slate-600 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20';

function Field({ label, id, ...props }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-300">
        {label}
      </label>
      <input id={id} name={id} className={inputClass} {...props} />
    </div>
  );
}

const getDefaultRedirect = (role) => {
  if (role === 'TURF_OWNER') return '/owner/dashboard';
  if (role === 'ADMIN') return '/admin/dashboard';
  return '/turfs';
};

export default function AuthPage({ mode }) {
  const isSignup = mode === 'signup';
  const navigate = useNavigate();
  const location = useLocation();
  const { user, register, login } = useAuth();

  const [role, setRole] = useState('CUSTOMER');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate(location.state?.from || getDefaultRedirect(user.role), { replace: true });
    }
  }, [user, navigate, location.state]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const form = event.currentTarget;
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    if (isSignup) {
      const fullName = form.elements.fullName.value.trim();
      const phone = form.elements.phone.value.trim();
      const confirmPassword = form.elements.confirmPassword.value;

      if (!fullName) {
        setError('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const created = await register({ fullName, email, phone, password, role });
        navigate(location.state?.from || getDefaultRedirect(created?.role), { replace: true });
      } catch (err) {
        setError(err.message || 'Registration failed');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const loggedIn = await login({ email, password });
      navigate(location.state?.from || getDefaultRedirect(loggedIn?.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050B08] text-slate-100 selection:bg-emerald-400 selection:text-slate-950">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <img src={stadiumBg} alt="" className="h-full w-full object-cover opacity-15" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#050B08]/80 via-[#050B08]/90 to-[#050B08]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 py-6 sm:px-8 sm:py-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="TurfHub home"
            className="font-display text-2xl font-black tracking-tight text-white"
          >
            Turf<span className="text-emerald-400">Hub</span>
          </Link>
          <Link
            to="/"
            className="flex items-center gap-2 text-sm text-slate-400 transition hover:text-emerald-300"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back to home
          </Link>
        </header>

        <div className="grid min-h-[calc(100svh-120px)] items-center gap-12 py-10 lg:grid-cols-2 lg:gap-24">
          <section className="hidden lg:block">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-300">
              <Trophy size={15} aria-hidden="true" /> Your next match starts here
            </div>
            <h1 className="font-display text-6xl font-black leading-tight tracking-tight">
              Your squad.
              <br />
              Your pitch.
              <br />
              <span className="text-emerald-400">Your game.</span>
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-slate-400">
              Discover verified football turfs across Dhaka, lock 1.5-hour slots with zero
              double-bookings, or manage your own arena schedule.
            </p>
            <ul className="mt-8 space-y-4 text-sm text-slate-300">
              {[
                'Discover turfs across 25 Dhaka zones on live map',
                'Atomic 10-minute slot locking during checkout',
                'Separate Player & Turf Owner dashboards',
              ].map((text) => (
                <li key={text} className="flex items-center gap-3">
                  <CheckCircle2 size={18} className="shrink-0 text-emerald-400" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </section>

          <section
            aria-labelledby="auth-title"
            className="mx-auto w-full max-w-md rounded-3xl border border-emerald-500/20 bg-[#0b1711]/95 p-6 shadow-2xl sm:p-8"
          >
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-emerald-400">
              {isSignup ? 'Join TurfHub' : 'Back to the game'}
            </p>
            <h2 id="auth-title" className="font-display text-3xl font-bold tracking-tight text-white">
              {isSignup ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="mb-6 mt-1.5 text-sm leading-relaxed text-slate-400">
              {isSignup
                ? 'Choose Player or Turf Owner to get started.'
                : 'Log in with your email and password.'}
            </p>

            <form onSubmit={handleSubmit} onChange={() => setError('')} className="space-y-4">
              {isSignup && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRole('CUSTOMER')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                        role === 'CUSTOMER'
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                          : 'border-white/10 bg-[#07110c] text-slate-400 hover:border-white/25'
                      }`}
                    >
                      <User size={15} /> Player
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('TURF_OWNER')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                        role === 'TURF_OWNER'
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                          : 'border-white/10 bg-[#07110c] text-slate-400 hover:border-white/25'
                      }`}
                    >
                      <Building2 size={15} /> Turf Owner
                    </button>
                  </div>

                  <Field
                    label="Full name"
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g., Tanvir Ahmed"
                    maxLength={80}
                    required
                  />

                  <Field
                    label="Phone (optional)"
                    id="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="Any phone number or leave blank"
                  />
                </>
              )}

              <Field
                label="Email or username"
                id="email"
                type="text"
                autoComplete="email"
                placeholder="you@example.com or username"
                required
              />

              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    placeholder={isSignup ? 'Create a password' : 'Enter your password'}
                    className={`${inputClass} pr-12`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 rounded-r-xl px-4 text-slate-400 hover:text-emerald-300"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {isSignup && (
                <Field
                  label="Confirm password"
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  required
                />
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-300"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <>
                    <span>{isSignup ? 'Create account' : 'Log in'}</span>
                    <ArrowRight size={17} aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-400">
              {isSignup ? 'Already have an account? ' : "Don't have an account? "}
              <Link
                to={isSignup ? '/login' : '/signup'}
                className="font-semibold text-emerald-400 underline-offset-4 hover:text-emerald-300 hover:underline"
              >
                {isSignup ? 'Log in' : 'Sign up'}
              </Link>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
