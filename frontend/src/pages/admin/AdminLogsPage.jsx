import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  Database,
  Cpu,
  Clock,
  Flag,
  Trash2,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  X,
  Star,
} from 'lucide-react';
import AdminLayout from '../../components/layout/AdminLayout';
import adminApi from '../../api/adminApi';

const CATEGORIES = ['ALL', 'MODERATION', 'SECURITY', 'BOOKING', 'HOLD', 'REVIEW'];

const SEVERITY_STYLE = {
  warning: 'bg-amber-400',
  success: 'bg-emerald-400',
  danger: 'bg-rose-400',
  info: 'bg-sky-400',
};

const formatUptime = (seconds = 0) => {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
};

export default function AdminLogsPage() {
  const [category, setCategory] = useState('ALL');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyReviewId, setBusyReviewId] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const loadLogs = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const res = await adminApi.getLogs({ category, limit: 60 });
        setData(res.data);
      } catch (err) {
        setError(err.message || 'Failed to load platform logs');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [category]
  );

  useEffect(() => {
    loadLogs(false);
    const interval = setInterval(() => loadLogs(true), 15000);
    return () => clearInterval(interval);
  }, [loadLogs]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleDismissFlag = async (reviewId) => {
    setBusyReviewId(reviewId);
    try {
      await adminApi.dismissFlaggedReview(reviewId);
      showToast('Review flag dismissed');
      await loadLogs(true);
    } catch (err) {
      setError(err.message || 'Failed to dismiss flag');
    } finally {
      setBusyReviewId('');
    }
  };

  const handleDeleteReview = async (reviewId) => {
    setBusyReviewId(reviewId);
    try {
      await adminApi.deleteFlaggedReview(reviewId);
      showToast('Flagged review removed & turf rating recalculated');
      await loadLogs(true);
    } catch (err) {
      setError(err.message || 'Failed to delete review');
    } finally {
      setBusyReviewId('');
    }
  };

  const logs = data?.logs || [];
  const flaggedReviews = data?.flaggedReviews || [];
  const health = data?.systemHealth || {};
  const stats = data?.collectionStats || {};

  return (
    <AdminLayout
      title="Live Platform Logs & System Stats"
      subtitle="Audit trail, real-time server health, MongoDB telemetry, and disputed review moderation"
      onRefresh={() => loadLogs(true)}
      refreshing={refreshing}
    >
      {toast && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 px-4 py-3 text-xs text-emerald-300 font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </span>
          <button onClick={() => setToast('')} className="text-emerald-200 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* System Health Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="rounded-2xl bg-[#081510] border border-emerald-500/20 p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="font-mono text-[10px] uppercase">MongoDB Atlas</span>
            <Database className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-black text-emerald-400 font-display">
            {health.dbState || 'CONNECTED'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {stats.turfs || 0} turfs • {stats.users || 0} users
          </div>
        </div>

        <div className="rounded-2xl bg-[#081510] border border-white/10 p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="font-mono text-[10px] uppercase">Server Uptime</span>
            <Clock className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-lg font-black text-white font-display">
            {formatUptime(health.uptimeSeconds)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {health.environment || 'development'}
          </div>
        </div>

        <div className="rounded-2xl bg-[#081510] border border-white/10 p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="font-mono text-[10px] uppercase">Runtime Memory</span>
            <Cpu className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-lg font-black text-white font-display">
            {health.memoryMb || 0} MB
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Node {health.nodeVersion || 'v24'}
          </div>
        </div>

        <div className="rounded-2xl bg-[#081510] border border-white/10 p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="font-mono text-[10px] uppercase">Total Records</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-black text-white font-display">
            {(stats.bookings || 0) + (stats.slotHolds || 0) + (stats.auditLogs || 0)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {stats.bookings || 0} bookings • {stats.auditLogs || 0} audits
          </div>
        </div>
      </div>

      {/* Flagged Reviews Moderation Queue */}
      <section className="rounded-3xl bg-[#07130F] border border-amber-500/20 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <Flag className="w-4 h-4 text-amber-400" />
            <div>
              <h2 className="text-sm font-black text-white font-display">
                Flagged Reviews Moderation ({flaggedReviews.length})
              </h2>
              <p className="text-[11px] text-slate-400">
                Disputed customer reviews escalated by turf owners
              </p>
            </div>
          </div>
        </div>

        {flaggedReviews.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">
            No flagged reviews awaiting moderation right now.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {flaggedReviews.map((r) => (
              <div
                key={r._id}
                className="rounded-2xl bg-[#040B08] border border-amber-500/25 p-4 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{r.turfId?.name || 'Turf Venue'}</div>
                    <div className="text-[11px] text-slate-400">
                      By {r.customerId?.fullName || 'Customer'} ({r.customerId?.email || 'N/A'})
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 font-mono font-bold text-[11px]">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    {r.rating}/5
                  </span>
                </div>
                {r.comment && <p className="text-slate-300 italic">&quot;{r.comment}&quot;</p>}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyReviewId === r._id}
                    onClick={() => handleDismissFlag(r._id)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-[11px] cursor-pointer"
                  >
                    Dismiss Flag
                  </button>
                  <button
                    type="button"
                    disabled={busyReviewId === r._id}
                    onClick={() => handleDeleteReview(r._id)}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete Review</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Live Audit & Event Stream */}
      <section className="rounded-3xl bg-[#07130F] border border-emerald-500/20 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/5">
          <div>
            <h2 className="text-base font-black text-white font-display">
              Live Platform Activity Stream
            </h2>
            <p className="text-[11px] text-slate-400">
              Auto-syncs every 15 seconds across moderation, security, holds, and bookings
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                  category === cat
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#040B08] text-slate-300 border border-white/10 hover:border-emerald-500/35'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-44 flex items-center justify-center text-emerald-400 gap-2 text-xs">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading live event stream...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No events recorded for this category yet.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {logs.map((log) => (
              <div
                key={log.id}
                className="py-3 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-white/[0.02] rounded-xl"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                      SEVERITY_STYLE[log.severity] || SEVERITY_STYLE.info
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-slate-100 font-semibold">{log.message}</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-white/5 text-emerald-300">
                        {log.category}
                      </span>
                      <span>{log.action}</span>
                      <span>• {log.actorName}</span>
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-500 shrink-0 pl-5 sm:pl-0">
                  {new Date(log.timestamp).toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </AdminLayout>
  );
}
