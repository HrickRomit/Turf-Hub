import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Building2,
  Users,
  ShieldAlert,
  CheckCircle2,
  Ban,
  RotateCcw,
  Loader2,
  AlertTriangle,
  X,
  Filter,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import AdminLayout from '../../components/layout/AdminLayout';
import adminApi from '../../api/adminApi';

export default function AdminUsersPage() {
  const [activeTab, setActiveTab] = useState('venues'); // 'venues' | 'users'
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [venues, setVenues] = useState([]);
  const [users, setUsers] = useState([]);
  const [zones, setZones] = useState([]);
  const [counts, setCounts] = useState({
    totalVenues: 0,
    activeVenues: 0,
    suspendedVenues: 0,
    totalUsers: 0,
    activeUsers: 0,
    suspendedUsers: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Confirmation modal (Matches Proposal Screen 3: "Confirm Suspension of Dhaka Arena?" [Cancel] [SUSPEND])
  const [confirmModal, setConfirmModal] = useState(null); // { targetEntity: 'TURF'|'USER', entityId, name, nextState: boolean }
  const [suspendReason, setSuspendReason] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadControls = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const res = await adminApi.getControls({
          search: debouncedSearch || undefined,
          area: areaFilter !== 'ALL' ? areaFilter : undefined,
          role: roleFilter !== 'ALL' ? roleFilter : undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
        });
        setVenues(res.data?.venues || []);
        setUsers(res.data?.users || []);
        setCounts(
          res.data?.counts || {
            totalVenues: 0,
            activeVenues: 0,
            suspendedVenues: 0,
            totalUsers: 0,
            activeUsers: 0,
            suspendedUsers: 0,
          }
        );
        if (res.data?.zones?.length) setZones(res.data.zones);
      } catch (err) {
        setError(err.message || 'Failed to load venue and user controls');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, areaFilter, roleFilter, statusFilter]
  );

  useEffect(() => {
    loadControls(false);
  }, [loadControls]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const executeToggleBan = async ({ targetEntity, entityId, state, reason = '' }) => {
    setBusyId(entityId);
    setError('');
    try {
      const res = await adminApi.toggleBan({ targetEntity, entityId, state, reason });
      setConfirmModal(null);
      setSuspendReason('');
      showToast(res.message || 'Status updated');
      await loadControls(true);
    } catch (err) {
      setError(err.message || 'Failed to update suspension status');
    } finally {
      setBusyId('');
    }
  };

  const requestVenueToggle = (venue) => {
    if (venue.isActive) {
      // Suspending an active venue opens the Proposal Screen 3 confirmation dialog
      setSuspendReason('');
      setConfirmModal({
        targetEntity: 'TURF',
        entityId: venue._id,
        name: venue.name,
        nextState: true,
      });
    } else {
      executeToggleBan({ targetEntity: 'TURF', entityId: venue._id, state: false });
    }
  };

  const requestUserToggle = (userItem) => {
    if (!userItem.isSuspended) {
      setSuspendReason('');
      setConfirmModal({
        targetEntity: 'USER',
        entityId: userItem._id,
        name: userItem.fullName,
        nextState: true,
      });
    } else {
      executeToggleBan({ targetEntity: 'USER', entityId: userItem._id, state: false });
    }
  };

  return (
    <AdminLayout
      title="Venue & User Controls"
      subtitle="Reported / Suspend Queue — Toggle live venue visibility or ban abusive user accounts"
      onRefresh={() => loadControls(true)}
      refreshing={refreshing}
      headerActions={
        <span className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs font-bold flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>
            {counts.suspendedVenues + counts.suspendedUsers} Suspended
          </span>
        </span>
      }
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

      {/* Search, Filters & Segmented Tabs (Matches Proposal Screen 3) */}
      <div className="rounded-3xl bg-[#07130F] border border-emerald-500/20 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'venues'
                  ? 'Search venues by name, area, or address...'
                  : 'Search users by name, email, or phone...'
              }
              className="w-full rounded-xl border border-white/10 bg-[#040B08] pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-400"
            />
          </div>

          <div className="md:col-span-3 relative">
            <Filter className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            {activeTab === 'venues' ? (
              <select
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#040B08] pl-10 pr-4 py-2.5 text-xs text-white outline-none focus:border-emerald-400"
              >
                <option value="ALL">Filter By Area: All</option>
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#040B08] pl-10 pr-4 py-2.5 text-xs text-white outline-none focus:border-emerald-400"
              >
                <option value="ALL">All Roles</option>
                <option value="CUSTOMER">Customers</option>
                <option value="TURF_OWNER">Turf Owners</option>
                <option value="ADMIN">Admins</option>
              </select>
            )}
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#040B08] px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-400"
            >
              <option value="ALL">Status: All</option>
              <option value="ACTIVE">Active Only</option>
              <option value="SUSPENDED">Suspended Only</option>
            </select>
          </div>
        </div>

        {/* Segmented Tab Bar: Active Venues | Users List */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#040B08] border border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('venues')}
            className={`py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'venues'
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Active Venues ({counts.totalVenues})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'users'
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Users List ({counts.totalUsers})</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-56 flex items-center justify-center text-emerald-400 gap-2 text-xs">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading platform accounts and venues...</span>
        </div>
      ) : activeTab === 'venues' ? (
        /* VENUES CONTROL LIST (Matches Proposal Screen 3) */
        venues.length === 0 ? (
          <div className="rounded-3xl bg-[#07130F] border border-white/5 p-10 text-center text-xs text-slate-400">
            No venues match your filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {venues.map((venue) => {
              const isBusy = busyId === venue._id;
              return (
                <div
                  key={venue._id}
                  className={`rounded-3xl bg-[#081510] border p-5 flex flex-col justify-between gap-4 transition-colors ${
                    venue.isActive ? 'border-emerald-500/20' : 'border-rose-500/35 bg-rose-950/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {venue.heroImage ? (
                        <img
                          src={venue.heroImage}
                          alt={venue.name}
                          className="w-12 h-12 rounded-2xl object-cover border border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                          <Building2 className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-white truncate">{venue.name}</h3>
                        <div className="text-[11px] font-mono text-slate-400">
                          ID #{venue.shortId} • {venue.verificationStatus}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span className="truncate">{venue.area}</span>
                          <span>• {venue.bookingCount} bookings</span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                        venue.isActive
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      }`}
                    >
                      {venue.isActive ? 'ACTIVE' : 'SUSPENDED'}
                    </span>
                  </div>

                  {/* Status Toggle Row (Matches Proposal Screen 3 Active toggle switch) */}
                  <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="text-slate-400">Owner: </span>
                      <span className="text-slate-200 font-semibold">
                        {venue.ownerId?.fullName || 'Partner'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`text-xs font-bold ${
                          venue.isActive ? 'text-emerald-400' : 'text-rose-300'
                        }`}
                      >
                        {venue.isActive ? 'Active' : 'Suspended'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={venue.isActive}
                        disabled={isBusy}
                        onClick={() => requestVenueToggle(venue)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                          venue.isActive ? 'bg-emerald-500' : 'bg-rose-500/50'
                        }`}
                        title={venue.isActive ? 'Suspend venue' : 'Reactivate venue'}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            venue.isActive ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : /* USERS CONTROL LIST (Matches Proposal Screen 3) */
      users.length === 0 ? (
        <div className="rounded-3xl bg-[#07130F] border border-white/5 p-10 text-center text-xs text-slate-400">
          No user accounts match your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {users.map((u) => {
            const isBusy = busyId === u._id;
            const isAdmin = u.role === 'ADMIN';
            return (
              <div
                key={u._id}
                className={`rounded-3xl bg-[#081510] border p-5 flex flex-col justify-between gap-4 ${
                  u.isSuspended ? 'border-rose-500/35 bg-rose-950/10' : 'border-emerald-500/20'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 ${
                        isAdmin
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : u.isSuspended
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                            : 'bg-white/10 text-white border border-white/10'
                      }`}
                    >
                      {u.fullName?.[0]?.toUpperCase() || 'U'}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-black text-white truncate">{u.fullName}</h3>
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        ({u.role === 'TURF_OWNER' ? 'Owner' : u.role === 'ADMIN' ? 'Admin' : 'Customer'}{' '}
                        ID: #{u.shortId}) • {u.email}
                      </div>
                      <div className="text-[11px] text-slate-300 mt-1 flex flex-wrap items-center gap-2">
                        {u.role === 'TURF_OWNER' ? (
                          <span className="font-semibold text-emerald-300">
                            Venues Owned: {u.turfsOwned}
                          </span>
                        ) : (
                          <span className="font-semibold text-emerald-300">
                            Matches Played: {u.matchesPlayed}
                          </span>
                        )}
                        {u.phone && <span className="text-slate-400">• {u.phone}</span>}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                      u.isSuspended
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                    }`}
                  >
                    {u.isSuspended ? 'SUSPENDED' : u.role}
                  </span>
                </div>

                {/* Action Row (Matches Proposal Screen 3 Ban/Suspend User button) */}
                <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-400">
                    Joined{' '}
                    {new Date(u.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>

                  {isAdmin ? (
                    <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Protected Admin</span>
                    </span>
                  ) : u.isSuspended ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => requestUserToggle(u)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      <span>Restore User</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => requestUserToggle(u)}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Ban / Suspend User</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Suspension Modal (Matches Proposal Screen 3: "Confirm Suspension of <Name>?" [Cancel] [SUSPEND]) */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#0A1611] border border-rose-500/40 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h3 className="text-base font-black text-white font-display">
                  Confirm Suspension of {confirmModal.name}?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {confirmModal.targetEntity === 'TURF'
                ? 'This venue will immediately be hidden from Dhaka discovery and new slot holds will be blocked. Existing confirmed bookings remain valid.'
                : 'This user account will immediately lose access to login, checkout holds, and bookings until restored by an administrator.'}
            </p>

            <input
              type="text"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Optional audit note / reason for suspension..."
              className="w-full rounded-xl border border-white/15 bg-[#040B08] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-rose-400"
            />

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmModal.entityId}
                onClick={() =>
                  executeToggleBan({
                    targetEntity: confirmModal.targetEntity,
                    entityId: confirmModal.entityId,
                    state: confirmModal.nextState,
                    reason: suspendReason.trim(),
                  })
                }
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busyId === confirmModal.entityId && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>SUSPEND</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
