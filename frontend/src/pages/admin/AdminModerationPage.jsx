import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  MapPin,
  CheckCircle2,
  XCircle,
  FileCheck2,
  User as UserIcon,
  Layers,
  Sparkles,
  ExternalLink,
  Loader2,
  AlertTriangle,
  X,
  Filter,
} from 'lucide-react';
import AdminLayout from '../../components/layout/AdminLayout';
import adminApi from '../../api/adminApi';

const STATUS_BADGE = {
  PENDING: 'bg-amber-400 text-slate-950',
  APPROVED: 'bg-emerald-400 text-slate-950',
  REJECTED: 'bg-rose-500 text-white',
};

const REJECTION_PRESETS = [
  'Trade license document missing or unverifiable',
  'Submitted coordinates fall outside Dhaka perimeter',
  'Venue photos or pitch dimensions are incomplete',
  'Duplicate facility listing detected',
];

const formatAmenity = (code) =>
  String(code)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

export default function AdminModerationPage() {
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [areaFilter, setAreaFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [turfs, setTurfs] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, all: 0 });
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Reject feedback modal state (PRD FR-ADM-01 mandatory feedback)
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadQueue = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const res = await adminApi.getPendingTurfs({
          status: statusFilter,
          area: areaFilter !== 'ALL' ? areaFilter : undefined,
          search: debouncedSearch || undefined,
          limit: 50,
        });
        setTurfs(res.data?.turfs || []);
        setCounts(res.data?.counts || { pending: 0, approved: 0, rejected: 0, all: 0 });
        if (res.data?.zones?.length) setZones(res.data.zones);
      } catch (err) {
        setError(err.message || 'Failed to load moderation queue');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, areaFilter, debouncedSearch]
  );

  useEffect(() => {
    loadQueue(false);
  }, [loadQueue]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleApprove = async (turf) => {
    setBusyId(turf._id);
    setError('');
    try {
      const res = await adminApi.verifyTurf({
        turfId: turf._id,
        status: 'APPROVED',
      });
      showToast(res.message || `${turf.name} approved & activated`);
      await loadQueue(true);
    } catch (err) {
      setError(err.message || 'Failed to approve venue');
    } finally {
      setBusyId('');
    }
  };

  const openRejectModal = (turf) => {
    setRejectTarget(turf);
    setRejectionReason(turf.rejectionReason || '');
    setRejectError('');
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      setRejectError('Feedback reason is required before rejecting a turf registration.');
      return;
    }

    setBusyId(rejectTarget._id);
    setRejectError('');
    try {
      const res = await adminApi.verifyTurf({
        turfId: rejectTarget._id,
        status: 'REJECTED',
        rejectionReason: rejectionReason.trim(),
      });
      setRejectTarget(null);
      setRejectionReason('');
      showToast(res.message || `${rejectTarget.name} rejected with feedback`);
      await loadQueue(true);
    } catch (err) {
      setRejectError(err.message || 'Failed to reject venue');
    } finally {
      setBusyId('');
    }
  };

  const statusTabs = [
    { id: 'PENDING', label: 'Pending Queue', count: counts.pending },
    { id: 'APPROVED', label: 'Approved', count: counts.approved },
    { id: 'REJECTED', label: 'Rejected', count: counts.rejected },
    { id: 'ALL', label: 'All Venues', count: counts.all },
  ];

  return (
    <AdminLayout
      title={`Pending Registration Queue (${counts.pending})`}
      subtitle="Verify trade licenses, Dhaka GeoJSON coordinates, amenities, and approve or reject venue listings"
      pendingCount={counts.pending}
      onRefresh={() => loadQueue(true)}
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

      {/* Search & Filter Controls (Matches Proposal Screen 2) */}
      <div className="rounded-3xl bg-[#07130F] border border-emerald-500/20 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-7 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search venues by name, address, or pitch format..."
              className="w-full rounded-xl border border-white/10 bg-[#040B08] pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-400"
            />
          </div>

          <div className="md:col-span-5 relative">
            <Filter className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#040B08] pl-10 pr-4 py-2.5 text-xs text-white outline-none focus:border-emerald-400"
            >
              <option value="ALL">Filter By Area: All Dhaka Zones</option>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="flex flex-wrap gap-2">
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#040B08] text-slate-300 border border-white/10 hover:border-emerald-500/40'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                    active ? 'bg-slate-950/20 text-slate-950' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Moderation Queue Cards (Matches Proposal Screen 2 Layout) */}
      {loading ? (
        <div className="h-56 flex items-center justify-center text-emerald-400 gap-2 text-xs">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading venue verification queue...</span>
        </div>
      ) : turfs.length === 0 ? (
        <div className="rounded-3xl bg-[#07130F] border border-white/5 p-12 text-center space-y-2.5">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
          <h2 className="text-base font-black text-white font-display">
            No venues match this filter
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {statusFilter === 'PENDING'
              ? 'There are currently no pending turf registrations waiting for approval. Switch to "Approved" or "All Venues" to inspect verified Dhaka facilities.'
              : 'Try clearing your search or Dhaka area filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {turfs.map((turf) => {
            const isBusy = busyId === turf._id;
            const statusClass =
              STATUS_BADGE[turf.verificationStatus] || 'bg-slate-600 text-white';

            return (
              <article
                key={turf._id}
                className="rounded-3xl bg-[#081510] border border-emerald-500/25 overflow-hidden shadow-xl flex flex-col justify-between"
              >
                <div>
                  {/* Dark Emerald Card Header (Proposal Screen 2 banner) */}
                  <div className="bg-gradient-to-r from-[#0B2B1E] via-[#0A2318] to-[#081A13] px-5 py-4 border-b border-emerald-500/20 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-black text-white font-display leading-snug">
                        {turf.name}
                      </h3>
                      <div className="text-[11px] text-emerald-300/90 flex items-center gap-1.5 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {turf.area} • {turf.address}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${statusClass}`}
                      >
                        {turf.verificationStatus}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        ID #{turf.shortId}
                      </span>
                    </div>
                  </div>

                  {/* Card Details Body */}
                  <div className="p-5 space-y-3.5 text-xs">
                    {turf.heroImage && (
                      <div className="h-36 rounded-2xl overflow-hidden border border-white/10 relative">
                        <img
                          src={turf.heroImage}
                          alt={turf.name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-emerald-500/30 text-[11px] font-mono font-bold text-emerald-300">
                          Peak: BDT {turf.hourlyRate?.toLocaleString()}/hr
                          {turf.offPeakHourlyRate
                            ? ` • Off-Peak: ${turf.offPeakHourlyRate.toLocaleString()}`
                            : ''}
                        </div>
                      </div>
                    )}

                    {/* Submitted by */}
                    <div className="flex items-start gap-2.5">
                      <UserIcon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-slate-400">Submitted by: </span>
                        <span className="font-bold text-white">
                          {turf.ownerId?.fullName || 'Unknown Owner'}
                        </span>
                        {turf.ownerId?.email && (
                          <span className="text-slate-400 ml-1.5 font-mono text-[11px]">
                            ({turf.ownerId.email})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Pitch Type */}
                    <div className="flex items-start gap-2.5">
                      <Layers className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-slate-400">Pitch Type: </span>
                        <span className="font-bold text-white">
                          {turf.pitchFormats?.join(', ') || '7-a-side'}
                        </span>
                        <span className="text-slate-400"> • {turf.dimensions}</span>
                      </div>
                    </div>

                    {/* Amenities */}
                    <div className="flex items-start gap-2.5">
                      <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-slate-400">Amenities: </span>
                        <span className="text-slate-200 font-medium">
                          {turf.amenities?.length
                            ? turf.amenities.map(formatAmenity).join(', ')
                            : 'Standard Pitch Setup'}
                        </span>
                      </div>
                    </div>

                    {/* Attached Documents / Coordinates Verified */}
                    <div className="rounded-2xl bg-[#040B08] border border-emerald-500/20 p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <FileCheck2
                          className={`w-4 h-4 shrink-0 ${
                            turf.coordinatesVerified ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        />
                        <div>
                          <div className="text-[11px] font-bold text-white">
                            Attached Documents:{' '}
                            <span
                              className={
                                turf.coordinatesVerified ? 'text-emerald-400' : 'text-amber-300'
                              }
                            >
                              {turf.tradeLicenseNumber
                                ? `License #${turf.tradeLicenseNumber} / `
                                : 'Trade License / '}
                              {turf.coordinatesVerified
                                ? 'Coordinates Verified'
                                : 'Outside Dhaka Bounds'}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            GeoJSON: {turf.coordinates?.lat?.toFixed(4)},{' '}
                            {turf.coordinates?.lng?.toFixed(4)}
                          </div>
                        </div>
                      </div>
                      <a
                        href={turf.googleMapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                      >
                        <span>Map</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    {/* Rejection Reason Display (if rejected) */}
                    {turf.verificationStatus === 'REJECTED' && turf.rejectionReason && (
                      <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-200">
                        <span className="font-bold text-rose-300 block mb-0.5">
                          Rejection Feedback Sent:
                        </span>
                        {turf.rejectionReason}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Footer (Matches Proposal Screen 2 Reject / Approve & Activate buttons) */}
                <div className="px-5 py-4 bg-[#050E0A] border-t border-white/5 flex items-center gap-3">
                  {turf.verificationStatus !== 'REJECTED' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openRejectModal(turf)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex flex-col items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span className="flex items-center gap-1.5">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </span>
                      <span className="text-[10px] font-normal text-rose-100/90">
                        (Feedback Required)
                      </span>
                    </button>
                  )}

                  {turf.verificationStatus !== 'APPROVED' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(turf)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex flex-col items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span className="flex items-center gap-1.5">
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>Approve &amp; Activate</span>
                      </span>
                      <span className="text-[10px] font-semibold text-slate-950/75">
                        Publish to Dhaka Map
                      </span>
                    </button>
                  )}

                  {turf.verificationStatus === 'APPROVED' && (
                    <div className="flex-1 py-2 px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{turf.isActive ? 'Live & Verified' : 'Approved (Suspended)'}</span>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Mandatory Rejection Feedback Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-lg rounded-3xl bg-[#091510] border border-rose-500/35 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white font-display">
                  Reject Venue Registration
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {rejectTarget.name} ({rejectTarget.area})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-400">Quick feedback presets:</div>
              <div className="flex flex-wrap gap-1.5">
                {REJECTION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setRejectionReason(preset);
                      setRejectError('');
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-rose-500/15 text-slate-300 hover:text-rose-200 border border-white/10 hover:border-rose-500/30 cursor-pointer transition-colors text-left"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="rejection-reason"
                className="block text-xs font-bold text-slate-200"
              >
                Mandatory Rejection Feedback *
              </label>
              <textarea
                id="rejection-reason"
                rows={3}
                required
                value={rejectionReason}
                onChange={(e) => {
                  setRejectionReason(e.target.value);
                  setRejectError('');
                }}
                placeholder="Explain why this listing was rejected and what the owner must correct..."
                className="w-full rounded-xl border border-white/15 bg-[#040B08] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-rose-400"
              />
            </div>

            {rejectError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-3 py-2 text-xs text-rose-300">
                {rejectError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === rejectTarget._id}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busyId === rejectTarget._id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Rejection</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
