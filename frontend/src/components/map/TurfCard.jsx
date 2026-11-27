import React from 'react';
import { MapPin, Star, Navigation, ArrowRight } from 'lucide-react';

const formatAmenity = (code) =>
  code
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

export default function TurfCard({ turf, isSelected, onSelect }) {
  const heroImg = turf.heroImage || turf.images?.find((i) => i.isHero)?.url || turf.images?.[0]?.url;

  return (
    <div
      onClick={() => onSelect(turf._id)}
      className={`rounded-2xl p-3.5 border transition-all cursor-pointer flex gap-3.5 ${
        isSelected
          ? 'bg-[#0e2219] border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.2)]'
          : 'bg-[#091510]/90 border-white/10 hover:border-emerald-500/40'
      }`}
    >
      {/* Thumbnail */}
      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-slate-900 shrink-0 relative">
        {heroImg && (
          <img src={heroImg} alt={turf.name} className="w-full h-full object-cover" />
        )}
        {typeof turf.distanceKm === 'number' && (
          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 text-emerald-300 font-mono text-[10px] font-bold flex items-center gap-0.5 border border-emerald-500/30">
            <Navigation className="w-2.5 h-2.5" />
            {turf.distanceKm} km
          </span>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-white leading-snug truncate">
              {turf.name}
            </h3>
            <span className="flex items-center gap-1 text-xs font-bold text-amber-400 shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-400" />
              {turf.ratingSummary?.average?.toFixed(1) || '4.5'}
              <span className="text-[10px] text-slate-400 font-normal">
                ({turf.ratingSummary?.reviewCount || 0})
              </span>
            </span>
          </div>

          <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5 truncate">
            <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
            {turf.area} • {turf.pitchFormats?.join(' / ')} • {turf.surface}
          </p>

          <div className="flex flex-wrap gap-1 mt-2">
            {(turf.amenities || []).slice(0, 3).map((a) => (
              <span
                key={a}
                className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-slate-300 border border-white/5"
              >
                {formatAmenity(a)}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 mt-2 border-t border-white/5">
          <div>
            <span className="text-sm font-black text-emerald-400 font-display">
              BDT {turf.hourlyRate?.toLocaleString()}/hr
            </span>
            {turf.offPeakHourlyRate && (
              <span className="text-[10px] text-slate-400 ml-1.5 font-mono">
                (Off-peak: {turf.offPeakHourlyRate})
              </span>
            )}
          </div>
          <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
            Inspect <ArrowRight className="w-3 h-3" />
          </span>
        </div>
      </div>
    </div>
  );
}
