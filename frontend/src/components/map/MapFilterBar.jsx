import React from 'react';
import { Search, Navigation, MapPin, List, Map as MapIcon, Loader2 } from 'lucide-react';

const PITCH_FORMATS = ['all', '5-a-side', '6-a-side', '7-a-side', '8-a-side'];

export default function MapFilterBar({
  search,
  onSearchChange,
  selectedArea,
  onAreaChange,
  pitchFormat,
  onPitchFormatChange,
  zones,
  gpsActive,
  gpsLoading,
  onUseGps,
  onClearGps,
  viewMode,
  onViewModeChange,
  resultCount,
}) {
  return (
    <div className="rounded-2xl bg-[#091510]/90 border border-emerald-500/20 p-3.5 backdrop-blur-xl space-y-3">
      <div className="flex flex-col lg:flex-row gap-2.5">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder='Search e.g. "Dhanmondi", "JAFF", "Bashundhara"...'
            className="w-full h-11 pl-10 pr-3 rounded-xl bg-[#050B08] border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Dhaka Zone Dropdown */}
        <div className="relative min-w-[190px]">
          <MapPin className="w-4 h-4 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={selectedArea}
            onChange={(e) => onAreaChange(e.target.value)}
            className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#050B08] border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="all">All Dhaka Zones (25)</option>
            {zones.map((z) => (
              <option key={z.name} value={z.name}>
                {z.name}
              </option>
            ))}
          </select>
        </div>

        {/* Pitch Format */}
        <select
          value={pitchFormat}
          onChange={(e) => onPitchFormatChange(e.target.value)}
          className="h-11 px-3 rounded-xl bg-[#050B08] border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
        >
          {PITCH_FORMATS.map((fmt) => (
            <option key={fmt} value={fmt}>
              {fmt === 'all' ? 'All Pitch Sizes' : fmt}
            </option>
          ))}
        </select>

        {/* Browser GPS "Near Me" Button */}
        <button
          type="button"
          onClick={gpsActive ? onClearGps : onUseGps}
          disabled={gpsLoading}
          className={`h-11 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 ${
            gpsActive
              ? 'bg-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.4)]'
              : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
          }`}
        >
          {gpsLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Navigation className="w-4 h-4" />
          )}
          <span>{gpsLoading ? 'Locating...' : gpsActive ? 'GPS Active (Clear)' : 'Use My GPS'}</span>
        </button>
      </div>

      {/* Mobile Toggle + Count */}
      <div className="flex items-center justify-between text-xs pt-1 border-t border-white/5">
        <span className="text-slate-400">
          Showing <strong className="text-emerald-400">{resultCount}</strong> verified Dhaka turfs
          {gpsActive && ' • Sorted nearest to your GPS'}
        </span>

        <div className="flex md:hidden items-center gap-1 bg-[#050B08] p-1 rounded-lg border border-white/10">
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            className={`px-2.5 py-1 rounded flex items-center gap-1 font-semibold ${
              viewMode === 'list' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            List
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('map')}
            className={`px-2.5 py-1 rounded flex items-center gap-1 font-semibold ${
              viewMode === 'map' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            Map
          </button>
        </div>
      </div>
    </div>
  );
}
