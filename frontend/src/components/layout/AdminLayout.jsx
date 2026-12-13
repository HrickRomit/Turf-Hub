import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShieldCheck,
  Users,
  ScrollText,
  Bell,
  LogOut,
  ArrowLeft,
  Menu,
  X,
  ChevronRight,
  MapPin,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  {
    to: '/admin/dashboard',
    label: 'Admin Dash',
    subtitle: 'Overview & KPIs',
    icon: LayoutDashboard,
  },
  {
    to: '/admin/moderation',
    label: 'Moderation',
    subtitle: 'Pending Approval',
    icon: ShieldCheck,
    showPendingBadge: true,
  },
  {
    to: '/admin/users',
    label: 'Users & Venues',
    subtitle: 'Suspend Controls',
    icon: Users,
  },
  {
    to: '/admin/logs',
    label: 'Live Logs',
    subtitle: 'System Stats',
    icon: ScrollText,
  },
];

export default function AdminLayout({
  title,
  subtitle,
  pendingCount = 0,
  onRefresh,
  refreshing = false,
  headerActions = null,
  children,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#040806] text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950 pb-16 lg:pb-0">
      {/* Mobile Top Header (matches Proposal Section 3 dark emerald banner) */}
      <header className="lg:hidden bg-gradient-to-r from-[#062016] via-[#071811] to-[#06130E] border-b border-emerald-500/25 px-4 py-3 flex items-center justify-between sticky top-0 z-40 backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl text-slate-300 hover:text-white bg-black/30 border border-white/10"
            aria-label="Toggle Admin Navigation"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex items-center gap-2">
            <span className="font-black text-white text-base tracking-tight font-display">
              Turf<span className="text-emerald-400">Hub</span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/40">
              Admin Portal
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/admin/moderation"
            className="relative p-2 rounded-xl bg-black/30 border border-white/10 text-slate-200 hover:text-emerald-300"
            aria-label="Pending moderation notifications"
          >
            <Bell className="w-4 h-4" />
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </Link>
          <button
            onClick={handleLogout}
            className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300"
            aria-label="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Desktop Sidebar & Mobile Drawer */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#06110D] border-r border-emerald-500/20 flex flex-col justify-between transition-transform duration-300 lg:translate-x-0 lg:static lg:h-screen lg:sticky lg:top-0 ${
            mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
          }`}
        >
          {/* Brand & Location Block */}
          <div className="p-5 border-b border-white/5 space-y-4">
            <div className="flex items-center justify-between">
              <Link
                to="/admin/dashboard"
                className="text-xl font-black tracking-tight text-white font-display flex items-center gap-1.5"
              >
                <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400 text-sm">
                  ⚡
                </span>
                <span>
                  Turf<span className="text-emerald-400">Hub</span>
                </span>
              </Link>
              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 font-bold tracking-wider">
                ADMIN PORTAL
              </span>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#0A1E16] to-[#07140F] border border-emerald-500/25 p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                  Dhaka, Bangladesh
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono">{todayLabel}</div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
            <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
              Platform Control
            </div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `w-full px-3.5 py-3 rounded-2xl transition-all flex items-center justify-between group ${
                      isActive
                        ? 'bg-gradient-to-r from-emerald-500/20 to-emerald-500/5 text-emerald-300 border border-emerald-500/40 font-bold shadow-[0_0_20px_rgba(16,185,129,0.1)]'
                        : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                            isActive
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-white/5 text-slate-400 group-hover:text-emerald-400'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold leading-tight">{item.label}</div>
                          <div className="text-[10px] text-slate-400">{item.subtitle}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {item.showPendingBadge && pendingCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-mono font-bold">
                            {pendingCount}
                          </span>
                        )}
                        <ChevronRight
                          className={`w-3.5 h-3.5 ${
                            isActive
                              ? 'text-emerald-400'
                              : 'text-slate-600 opacity-0 group-hover:opacity-100'
                          }`}
                        />
                      </div>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Footer Controls */}
          <div className="p-4 border-t border-white/5 bg-[#050E0A] space-y-2">
            <div className="flex items-center gap-2.5 px-2 pb-2">
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center justify-center font-black text-xs">
                {user?.fullName?.[0]?.toUpperCase() || 'A'}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {user?.fullName || 'Platform Administrator'}
                </div>
                <div className="text-[10px] text-emerald-400 font-mono truncate">
                  @{user?.email || 'admin'} • ADMIN
                </div>
              </div>
            </div>
            <Link
              to="/"
              className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-emerald-400 text-xs font-medium flex items-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>View Public Website</span>
            </Link>
            <button
              onClick={handleLogout}
              className="w-full py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out of Admin</span>
            </button>
          </div>
        </aside>

        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/70 z-40 lg:hidden backdrop-blur-sm"
          />
        )}

        {/* Main Workspace */}
        <main className="flex-1 flex flex-col min-w-0">
          {/* Desktop Top Header */}
          <div className="hidden lg:flex items-center justify-between px-8 py-4 bg-[#06110D]/80 backdrop-blur-xl border-b border-emerald-500/15 sticky top-0 z-30">
            <div>
              <h1 className="text-lg font-black text-white tracking-tight font-display">
                {title}
              </h1>
              {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
            </div>

            <div className="flex items-center gap-3 text-xs">
              {headerActions}
              {onRefresh && (
                <button
                  onClick={onRefresh}
                  disabled={refreshing}
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 flex items-center gap-1.5 font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}

              <Link
                to="/admin/moderation"
                className="relative p-2.5 rounded-xl bg-[#091813] border border-emerald-500/25 text-slate-200 hover:text-emerald-300 transition-colors"
                title="Pending Turf Queue"
              >
                <Bell className="w-4 h-4" />
                {pendingCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center shadow">
                    {pendingCount}
                  </span>
                )}
              </Link>

              <span className="text-slate-400 flex items-center gap-1.5 font-mono pl-2 border-l border-white/10">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>{todayLabel}</span>
              </span>
            </div>
          </div>

          {/* Mobile Page Heading */}
          <div className="lg:hidden px-4 pt-4 pb-1 flex items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-black text-white font-display">{title}</h1>
              {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
            </div>
            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={refreshing}
                className="p-2 rounded-xl bg-white/5 border border-white/10 text-emerald-400"
                aria-label="Refresh data"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Tab Navigation (matches Proposal Section 3 bottom bar) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#06130E]/95 backdrop-blur-xl border-t border-emerald-500/25 grid grid-cols-4 px-2 py-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold transition-colors ${
                  isActive ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-400 hover:text-slate-200'
                }`
              }
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-[72px]">{item.label}</span>
              {item.showPendingBadge && pendingCount > 0 && (
                <span className="absolute top-0.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black flex items-center justify-center">
                  {pendingCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
