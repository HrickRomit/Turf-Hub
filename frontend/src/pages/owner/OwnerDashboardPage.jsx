import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  DollarSign,
  Tags,
  BarChart3,
  User,
  Clock,
  TrendingUp,
  CheckCircle2,
  Plus,
  Sparkles,
  ChevronRight,
  Menu,
  X,
  ArrowLeft,
  ShieldCheck,
  FileText,
  RotateCcw,
  LogOut,
  Loader2,
  Building2,
} from 'lucide-react';
import ownerApi from '../../api/ownerApi';
import { useAuth } from '../../context/AuthContext';
import OwnerSchedulePanel from '../../components/owner/OwnerSchedulePanel';
import OwnerBookingsReviewsPanel from '../../components/owner/OwnerBookingsReviewsPanel';

export default function OwnerDashboardPage({ initialTab = 'dashboard' }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeNav, setActiveNav] = useState(initialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState(null);
  const [selectedTurfId, setSelectedTurfId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Add Turf modal state
  const [showAddTurf, setShowAddTurf] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: '',
    area: 'Bashundhara R/A',
    address: '',
    dimensions: '7-a-side: 40m x 20m',
    hourlyRate: '2500',
    offPeakHourlyRate: '1800',
    description: '',
  });

  const navItems = [
    { id: 'dashboard', label: '1. Dashboard & Stats', icon: LayoutDashboard },
    { id: 'schedule', label: '2. Daily Schedule & Slots', icon: Calendar },
    { id: 'bookings', label: '3. Bookings & Reviews', icon: Tags },
    { id: 'profile', label: '4. Owner Profile', icon: User },
  ];

  const loadDashboard = useCallback(async (turfId) => {
    setLoading(true);
    setError('');
    try {
      const res = await ownerApi.getDashboard(turfId);
      setDashboard(res.data);
      if (res.data?.selectedTurf?._id) {
        setSelectedTurfId(res.data.selectedTurf._id);
      }
      if (res.data?.zones?.length && !form.area) {
        setForm((prev) => ({ ...prev, area: res.data.zones[0] }));
      }
    } catch (err) {
      setError(err.message || 'Failed to load owner dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const onBotUpdate = () => loadDashboard(selectedTurfId || undefined);
    window.addEventListener('turfhub:owner-data-updated', onBotUpdate);
    return () => window.removeEventListener('turfhub:owner-data-updated', onBotUpdate);
  }, [loadDashboard, selectedTurfId]);

  const handleTurfSwitch = (e) => {
    const id = e.target.value;
    setSelectedTurfId(id);
    loadDashboard(id);
  };

  const handleCreateTurf = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const res = await ownerApi.createTurf(form);
      setShowAddTurf(false);
      setForm({
        name: '',
        area: dashboard?.zones?.[0] || 'Bashundhara R/A',
        address: '',
        dimensions: '7-a-side: 40m x 20m',
        hourlyRate: '2500',
        offPeakHourlyRate: '1800',
        description: '',
      });
      await loadDashboard(res.data?.turf?._id);
    } catch (err) {
      setError(err.message || 'Could not register turf');
    } finally {
      setCreating(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const turfs = dashboard?.turfs || [];
  const selectedTurf = dashboard?.selectedTurf;
  const stats = dashboard?.stats || {
    todaysRevenue: 0,
    occupancyRate: 0,
    occupiedSlots: 0,
    totalDailySlots: 12,
    activeBookings: 0,
    cancelledBookings: 0,
  };
  const weeklyAnalytics = dashboard?.weeklyAnalytics || [];
  const maxWeeklyRevenue = Math.max(1, ...weeklyAnalytics.map((w) => w.revenue));
  const recentBookings = dashboard?.recentBookings || [];
  const recentReviews = dashboard?.recentReviews || [];
  const zones = dashboard?.zones || ['Bashundhara R/A', 'Dhanmondi', 'Uttara', 'Mirpur'];
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-[#040806] text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950">
      {/* Mobile Top Header */}
      <header className="lg:hidden bg-[#07130F] border-b border-emerald-500/20 px-4 py-3 flex items-center justify-between sticky top-0 z-40 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl text-slate-300 hover:text-white bg-slate-900 border border-white/10"
            aria-label="Toggle Navigation"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="font-extrabold text-white text-base">
            Turf<span className="text-emerald-400">Hub</span> Owner
          </span>
        </div>
        <button onClick={handleLogout} className="text-xs text-rose-300 flex items-center gap-1">
          <LogOut className="w-3.5 h-3.5" /> Log out
        </button>
      </header>

      <div className="flex-1 flex">
        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#06110D] border-r border-emerald-500/15 flex flex-col justify-between transition-transform duration-300 lg:translate-x-0 lg:static lg:h-screen lg:sticky lg:top-0 ${
            mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
          }`}
        >
          <div className="p-5 border-b border-white/5 space-y-4">
            <div className="flex items-center justify-between">
              <Link to="/" className="text-xl font-black tracking-tight text-white font-display">
                Turf<span className="text-emerald-400">Hub</span>
              </Link>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                OWNER
              </span>
            </div>

            {selectedTurf ? (
              <div className="rounded-2xl bg-[#091813] border border-emerald-500/20 p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white truncate max-w-[160px]">
                    {selectedTurf.name}
                  </span>
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                    <ShieldCheck className="w-3 h-3" />
                    {selectedTurf.verificationStatus}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">{selectedTurf.area}, Dhaka</div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#091813] border border-white/10 p-3 text-[11px] text-slate-400">
                No venue registered yet
              </div>
            )}
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
            <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
              Owner Portal
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-3 rounded-2xl transition-all flex items-center justify-between group cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-500/20 to-emerald-500/5 text-emerald-400 border border-emerald-500/40 font-bold'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                        isActive
                          ? 'bg-emerald-500 text-slate-950 font-bold'
                          : 'bg-white/5 text-slate-400 group-hover:text-emerald-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-semibold">{item.label}</span>
                  </div>
                  <ChevronRight
                    className={`w-3.5 h-3.5 ${
                      isActive ? 'text-emerald-400' : 'text-slate-600 opacity-0 group-hover:opacity-100'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-white/5 bg-[#050E0A] space-y-2">
            <Link
              to="/"
              className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-emerald-400 text-xs font-medium flex items-center gap-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Website</span>
            </Link>
            <button
              onClick={handleLogout}
              className="w-full py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </aside>

        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/70 z-40 lg:hidden backdrop-blur-sm"
          />
        )}

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
          <div className="hidden lg:flex items-center justify-between px-8 py-4 bg-[#06110D]/70 backdrop-blur-xl border-b border-white/5 sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-slate-400">Venue:</span>
              {turfs.length > 0 ? (
                <select
                  value={selectedTurfId}
                  onChange={handleTurfSwitch}
                  className="bg-[#091813] border border-emerald-500/30 rounded-xl px-3 py-1.5 text-xs font-bold text-white outline-none"
                >
                  {turfs.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name} — {t.area}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-semibold text-slate-400">No venues yet</span>
              )}
              <button
                onClick={() => setShowAddTurf(true)}
                className="text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Venue
              </button>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <span className="text-slate-400 flex items-center gap-1.5 font-mono">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>{todayLabel}</span>
              </span>
              <div className="flex items-center gap-2 pl-3 border-l border-white/10">
                <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
                  {user?.fullName?.[0]?.toUpperCase() || 'O'}
                </div>
                <div>
                  <div className="text-xs font-bold text-white leading-tight">{user?.fullName}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{user?.role}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                {error}
              </div>
            )}

            {loading ? (
              <div className="h-64 flex items-center justify-center text-emerald-400 gap-2 text-xs">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Loading live owner dashboard from MongoDB...</span>
              </div>
            ) : activeNav === 'profile' ? (
              <section className="rounded-3xl bg-[#091410] border border-emerald-500/20 p-6 space-y-4">
                <h2 className="text-lg font-bold text-white">Owner Profile</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5">
                    <span className="text-slate-400 block">Name</span>
                    <span className="font-bold text-white">{user?.fullName}</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5">
                    <span className="text-slate-400 block">Email / Username</span>
                    <span className="font-bold text-white">{user?.email}</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5">
                    <span className="text-slate-400 block">Registered Venues</span>
                    <span className="font-bold text-emerald-400">{turfs.length}</span>
                  </div>
                </div>
              </section>
            ) : activeNav === 'schedule' ? (
              <OwnerSchedulePanel
                turf={selectedTurf}
                onRatesUpdated={() => loadDashboard(selectedTurf?._id)}
              />
            ) : activeNav === 'bookings' ? (
              <OwnerBookingsReviewsPanel
                turf={selectedTurf}
                onUpdated={() => loadDashboard(selectedTurf?._id)}
              />
            ) : !selectedTurf ? (
              <section className="rounded-3xl bg-[#091410] border border-emerald-500/30 p-10 text-center space-y-4">
                <Building2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <h1 className="text-2xl font-black text-white font-display">
                  Register Your First Turf Venue
                </h1>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Add your Dhaka turf arena to start tracking live revenue, slot occupancy, and customer bookings.
                </p>
                <button
                  onClick={() => setShowAddTurf(true)}
                  className="px-6 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Register Turf Venue
                </button>
              </section>
            ) : (
              <>
                {/* Banner */}
                <div className="rounded-3xl bg-gradient-to-r from-emerald-950/70 via-[#071510] to-[#0A1D16] border border-emerald-500/20 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold">
                      Live MongoDB Stats • {selectedTurf.area}
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black text-white font-display">
                      {selectedTurf.name}
                    </h1>
                    <p className="text-xs text-slate-300">{selectedTurf.address}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => setShowAddTurf(true)}
                      className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Add Venue
                    </button>
                    <Link
                      to={`/turfs/${selectedTurf._id}/book`}
                      className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-semibold text-slate-200"
                    >
                      View Public Slots
                    </Link>
                  </div>
                </div>

                {/* 4 Live KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-[#091410] border border-white/5 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                      <span>Today&apos;s Revenue</span>
                      <span className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 font-bold">
                        ৳
                      </span>
                    </div>
                    <div className="text-2xl font-black text-emerald-400 font-display">
                      BDT {stats.todaysRevenue.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      Peak: ৳{selectedTurf.hourlyRate?.toLocaleString()} • Off-Peak: ৳
                      {selectedTurf.offPeakHourlyRate?.toLocaleString()}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#091410] border border-white/5 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                      <span>Occupancy Rate</span>
                      <TrendingUp className="w-4 h-4 text-blue-400" />
                    </div>
                    <div className="text-2xl font-black text-white font-display">
                      {stats.occupancyRate}%
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {stats.occupiedSlots} of {stats.totalDailySlots} daily slots filled
                    </div>
                    <div className="w-full bg-slate-800/80 h-1.5 rounded-full overflow-hidden mt-3">
                      <div
                        className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full"
                        style={{ width: `${stats.occupancyRate}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#091410] border border-white/5 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                      <span>Active Bookings</span>
                      <Calendar className="w-4 h-4 text-teal-400" />
                    </div>
                    <div className="text-2xl font-black text-white font-display">
                      {stats.activeBookings}
                    </div>
                    <div className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Confirmed reservations
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#091410] border border-white/5 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                      <span>Refund / Cancelled</span>
                      <RotateCcw className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="text-2xl font-black text-amber-400 font-display">
                      {stats.cancelledBookings}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">Cancelled bookings</div>
                  </div>
                </div>

                {/* Live 7-Day Weekly Booking Analytics */}
                <div className="rounded-3xl bg-[#07130F] border border-white/5 p-6 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/5">
                    <div>
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-emerald-400" />
                        <span>Weekly Booking Analytics (Last 7 Days)</span>
                      </h2>
                    </div>
                    <span className="text-xs font-mono text-emerald-400">
                      Rating: {selectedTurf.ratingSummary?.average || 0} ★ (
                      {selectedTurf.ratingSummary?.reviewCount || 0})
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-3 pt-2">
                    {weeklyAnalytics.map((bar) => {
                      const heightPct =
                        bar.revenue > 0
                          ? Math.max(12, Math.round((bar.revenue / maxWeeklyRevenue) * 100))
                          : 4;
                      return (
                        <div key={bar.date} className="flex flex-col items-center gap-2">
                          <span className="text-[10px] font-mono text-slate-400">
                            ৳{bar.revenue.toLocaleString()}
                          </span>
                          <div className="w-full bg-slate-900 h-28 rounded-xl flex items-end p-1 overflow-hidden">
                            <div
                              className={`w-full rounded-lg transition-all ${
                                bar.isToday
                                  ? 'bg-gradient-to-t from-emerald-500 to-teal-400'
                                  : bar.revenue > 0
                                    ? 'bg-emerald-600'
                                    : 'bg-slate-800'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span
                            className={`text-xs font-semibold ${
                              bar.isToday ? 'text-emerald-400' : 'text-slate-300'
                            }`}
                          >
                            {bar.day}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Bookings & Live Reviews */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-3xl bg-[#07130F] border border-white/5 p-6 space-y-4">
                    <h2 className="text-base font-bold text-white flex items-center gap-2 pb-3 border-b border-white/5">
                      <FileText className="w-5 h-5 text-emerald-400" />
                      <span>Recent Bookings</span>
                    </h2>
                    {recentBookings.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4">No bookings for this venue yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {recentBookings.map((b) => (
                          <div
                            key={b._id}
                            className="p-3.5 rounded-2xl bg-[#091511] border border-emerald-500/20 flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="font-bold text-white">
                                {b.customerId?.fullName || 'Customer'} •{' '}
                                <span className="font-mono text-emerald-400">{b.bookingRef}</span>
                              </div>
                              <div className="text-slate-400 mt-0.5">
                                {b.slotDate} • {b.startTime} – {b.endTime}
                              </div>
                            </div>
                            <span className="font-mono font-bold text-emerald-300">
                              ৳{b.totalPrice?.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-3xl bg-[#07130F] border border-white/5 p-6 space-y-4">
                    <h2 className="text-base font-bold text-white flex items-center gap-2 pb-3 border-b border-white/5">
                      <Sparkles className="w-5 h-5 text-yellow-400" />
                      <span>Verified Customer Reviews</span>
                    </h2>
                    {recentReviews.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4">No customer reviews yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {recentReviews.map((r) => (
                          <div
                            key={r._id}
                            className="p-3.5 rounded-2xl bg-[#091511] border border-white/5 space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">
                                {r.customerId?.fullName || 'Player'}
                              </span>
                              <span className="text-yellow-400 font-mono font-bold">
                                ★ {r.rating}/5
                              </span>
                            </div>
                            {r.comment && <p className="text-slate-300 italic">&quot;{r.comment}&quot;</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      {/* Add Turf Modal */}
      {showAddTurf && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateTurf}
            className="w-full max-w-lg rounded-3xl bg-[#091510] border border-emerald-500/30 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Register Turf Venue</h3>
              <button
                type="button"
                onClick={() => setShowAddTurf(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                required
                placeholder="Venue Name (e.g., Bashundhara Arena)"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="sm:col-span-2 rounded-xl border border-white/10 bg-[#050B08] px-3.5 py-2.5 text-white outline-none focus:border-emerald-400"
              />
              <select
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#050B08] px-3.5 py-2.5 text-white outline-none focus:border-emerald-400"
              >
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Dimensions (e.g., 7-a-side: 40m x 20m)"
                value={form.dimensions}
                onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#050B08] px-3.5 py-2.5 text-white outline-none focus:border-emerald-400"
              />
              <input
                required
                placeholder="Full Street Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="sm:col-span-2 rounded-xl border border-white/10 bg-[#050B08] px-3.5 py-2.5 text-white outline-none focus:border-emerald-400"
              />
              <input
                required
                type="number"
                min="500"
                placeholder="Peak Rate (BDT)"
                value={form.hourlyRate}
                onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#050B08] px-3.5 py-2.5 text-white outline-none focus:border-emerald-400"
              />
              <input
                required
                type="number"
                min="500"
                placeholder="Off-Peak Rate (BDT)"
                value={form.offPeakHourlyRate}
                onChange={(e) => setForm({ ...form, offPeakHourlyRate: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#050B08] px-3.5 py-2.5 text-white outline-none focus:border-emerald-400"
              />
              <textarea
                rows={2}
                placeholder="Short description (optional)"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="sm:col-span-2 rounded-xl border border-white/10 bg-[#050B08] px-3.5 py-2.5 text-white outline-none focus:border-emerald-400"
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {creating ? 'Submitting...' : 'Submit Turf for Verification'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
