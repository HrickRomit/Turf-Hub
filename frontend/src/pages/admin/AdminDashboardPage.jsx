import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Building2,
  Timer,
  Banknote,
  Activity,
  Users,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Database,
  Flag,
} from 'lucide-react';
import AdminLayout from '../../components/layout/AdminLayout';
import adminApi from '../../api/adminApi';

const SEVERITY_DOT = {
  warning: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]',
  success: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]',
  danger: 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.7)]',
  info: 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.7)]',
};

const formatRelativeTime = (iso) => {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (isSilent = false) => {
    if (isSilent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const res = await adminApi.getDashboard();
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load admin dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
    const interval = setInterval(() => loadDashboard(true), 15000);
    return () => clearInterval(interval);
  }, [loadDashboard]);

  const metrics = data?.metrics || {
    pendingTurfs: 0,
    activeVenues: 0,
    totalVenues: 0,
    suspendedVenues: 0,
    activeHolds: 0,
    todaysRevenue: 0,
    todaysBookingsCount: 0,
    totalRevenue: 0,
    totalUsers: 0,
    customerCount: 0,
    ownerCount: 0,
    suspendedUsers: 0,
    totalBookings: 0,
    flaggedReviews: 0,
  };
  const liveLogs = data?.liveLogs || [];
  const pendingPreview = data?.pendingPreview || [];
  const systemHealth = data?.systemHealth;

  return (
    <AdminLayout
      title="System Admin Dashboard & Metrics"
      subtitle="Real-time Dhaka platform overview, moderation workload, and live telemetry"
      pendingCount={metrics.pendingTurfs}
      onRefresh={() => loadDashboard(true)}
      refreshing={refreshing}
    >
      {error && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="h-64 flex items-center justify-center text-emerald-400 gap-2.5 text-xs">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading live platform metrics...</span>
        </div>
      ) : (
        <>
          {/* 4 Primary KPI Cards (Matches Proposal Section 3 Screen 1) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* PENDING TURFS — Highlighted Green Card */}
            <Link
              to="/admin/moderation"
              className="group rounded-3xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 p-5 sm:p-6 shadow-[0_10px_35px_rgba(16,185,129,0.25)] border border-emerald-400/40 flex flex-col justify-between transition-transform hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-50/90">
                  Pending Turfs
                </span>
                <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-white">
                  <Clock className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-4">
                <div className="text-4xl font-black text-white font-display tracking-tight">
                  {metrics.pendingTurfs}
                </div>
                <div className="mt-1.5 text-[11px] font-semibold text-emerald-50/90 flex items-center gap-1">
                  <span>Review queue</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </Link>

            {/* ACTIVE VENUES */}
            <Link
              to="/admin/users"
              className="rounded-3xl bg-[#091510] border border-emerald-500/20 hover:border-emerald-500/45 p-5 sm:p-6 flex flex-col justify-between transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Active Venues
                </span>
                <span className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                  <Building2 className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-4">
                <div className="text-4xl font-black text-white font-display tracking-tight">
                  {metrics.activeVenues}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-400">
                  {metrics.totalVenues} total • {metrics.suspendedVenues} suspended
                </div>
              </div>
            </Link>

            {/* ACTIVE HOLDS */}
            <Link
              to="/admin/logs"
              className="rounded-3xl bg-[#091510] border border-amber-500/20 hover:border-amber-500/45 p-5 sm:p-6 flex flex-col justify-between transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Active Holds
                </span>
                <span className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-400">
                  <Timer className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-4">
                <div className="text-4xl font-black text-amber-300 font-display tracking-tight">
                  {metrics.activeHolds}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-400">
                  10-min checkout locks active
                </div>
              </div>
            </Link>

            {/* TODAY'S REVENUE */}
            <div className="rounded-3xl bg-[#091510] border border-emerald-500/20 p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Today&apos;s Revenue
                </span>
                <span className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                  <Banknote className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-4">
                <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-display tracking-tight">
                  BDT {metrics.todaysRevenue.toLocaleString()}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-400">
                  All-time: BDT {metrics.totalRevenue.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Ecosystem Health Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-2xl bg-[#07120E] border border-white/5 px-4 py-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-mono">
                  Registered Users
                </div>
                <div className="text-lg font-black text-white mt-0.5">{metrics.totalUsers}</div>
                <div className="text-[10px] text-slate-400">
                  {metrics.customerCount} players • {metrics.ownerCount} owners
                </div>
              </div>
              <Users className="w-5 h-5 text-emerald-400/70" />
            </div>

            <div className="rounded-2xl bg-[#07120E] border border-white/5 px-4 py-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-mono">
                  Suspended Accounts
                </div>
                <div className="text-lg font-black text-rose-300 mt-0.5">
                  {metrics.suspendedUsers}
                </div>
                <div className="text-[10px] text-slate-400">
                  {metrics.suspendedVenues} venues paused
                </div>
              </div>
              <ShieldAlert className="w-5 h-5 text-rose-400/70" />
            </div>

            <div className="rounded-2xl bg-[#07120E] border border-white/5 px-4 py-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-mono">
                  Flagged Reviews
                </div>
                <div className="text-lg font-black text-amber-300 mt-0.5">
                  {metrics.flaggedReviews}
                </div>
                <div className="text-[10px] text-slate-400">
                  {metrics.totalBookings} total bookings
                </div>
              </div>
              <Flag className="w-5 h-5 text-amber-400/70" />
            </div>

            <div className="rounded-2xl bg-[#07120E] border border-white/5 px-4 py-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-mono">
                  MongoDB Status
                </div>
                <div className="text-sm font-black text-emerald-400 mt-1 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {systemHealth?.dbState || 'CONNECTED'}
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {systemHealth?.nodeVersion} • {systemHealth?.memoryMb || 0} MB
                </div>
              </div>
              <Database className="w-5 h-5 text-emerald-400/70" />
            </div>
          </div>

          {/* Main Grid: Live Platform Logs (Left 7 cols) + Pending Queue Snapshot (Right 5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Live Platform Logs (Proposal Screen 1) */}
            <section className="lg:col-span-7 rounded-3xl bg-[#07130F] border border-emerald-500/20 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-white font-display">
                      Live Platform Logs
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Real-time slot holds, bookings, and moderation events
                    </p>
                  </div>
                </div>
                <Link
                  to="/admin/logs"
                  className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                >
                  <span>Full Logs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {liveLogs.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No platform events recorded yet. Activity from bookings, holds, and moderation will appear here live.
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {liveLogs.slice(0, 10).map((log) => (
                    <div
                      key={log.id}
                      className="py-3 flex items-start justify-between gap-3 text-xs hover:bg-white/[0.02] px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                            SEVERITY_DOT[log.severity] || SEVERITY_DOT.info
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-slate-100 font-semibold leading-snug">
                            {log.message}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2 font-mono">
                            <span className="px-1.5 py-0.5 rounded bg-white/5 text-slate-300">
                              {log.category}
                            </span>
                            <span>by {log.actorName}</span>
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0 mt-0.5">
                        {formatRelativeTime(log.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Pending Turf Registrations Snapshot */}
            <section className="lg:col-span-5 rounded-3xl bg-[#07130F] border border-emerald-500/20 p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <div>
                    <h2 className="text-base font-black text-white font-display">
                      Awaiting Approval
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Venues queued for license & coordinate review
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-mono font-bold">
                    {metrics.pendingTurfs}
                  </span>
                </div>

                {pendingPreview.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                    <div className="text-sm font-bold text-white">Moderation queue is clear</div>
                    <p className="text-xs text-slate-400">
                      All submitted Dhaka turf registrations have been reviewed.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingPreview.map((turf) => (
                      <div
                        key={turf._id}
                        className="rounded-2xl bg-[#091813] border border-emerald-500/20 p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-black text-white truncate">
                              {turf.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {turf.area} • Submitted by {turf.ownerId?.fullName || 'Owner'}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[10px] font-black shrink-0">
                            PENDING
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>{turf.pitchFormats?.join(', ') || turf.dimensions}</span>
                          <span className="font-mono text-emerald-400 font-bold">
                            BDT {turf.hourlyRate?.toLocaleString()}/hr
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Link
                to="/admin/moderation"
                className="w-full py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <span>Open Moderation Queue</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </section>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
