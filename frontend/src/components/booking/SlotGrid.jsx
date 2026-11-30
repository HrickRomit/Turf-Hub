import React from 'react';
import { Sun, Moon, Clock, Lock, CheckCircle2 } from 'lucide-react';

function SlotCard({ slot, isSelected, onSelect }) {
  const isAvailable = slot.status === 'AVAILABLE';
  const isHeld = slot.status === 'HELD';
  const canClick = isAvailable || slot.isHeldByMe;

  return (
    <div
      onClick={() => canClick && onSelect(slot)}
      className={`rounded-2xl p-3.5 border transition-all text-left flex flex-col justify-between ${isSelected
        ? 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.35)] scale-[1.02]'
        : isAvailable
          ? 'bg-[#08130e]/85 border-emerald-500/20 hover:border-emerald-500/50 cursor-pointer'
          : isHeld
            ? 'bg-[#181206]/85 border-amber-500/40 opacity-80 cursor-not-allowed'
            : 'bg-slate-900/40 border-white/5 opacity-50 cursor-not-allowed'
        }`}
    >
      <div className="flex items-start justify-between gap-1.5 mb-2">
        <div className="flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold text-white">
          <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{slot.timeWindow}</span>
        </div>
        {isSelected ? (
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> SELECTED
          </span>
        ) : isAvailable ? (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Available
          </span>
        ) : isHeld ? (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
            <Lock className="w-2.5 h-2.5" /> In Checkout
          </span>
        ) : (
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
            Booked
          </span>
        )}
      </div>

      <div className="flex items-center justify-between text-xs pt-1 border-t border-white/5">
        <span className="text-[11px] text-slate-400">{slot.label} (1.5 hrs)</span>
        <span className="font-extrabold text-emerald-400 font-mono text-sm">
          BDT {slot.price?.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

export default function SlotGrid({ daytimeSlots, primeSlots, selectedSlot, onSelectSlot }) {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white uppercase tracking-wider border-b border-white/5 pb-2">
          <Sun className="w-4 h-4 text-amber-400" />
          <span>Daytime &amp; Early Slots (Off-Peak)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {daytimeSlots?.map((slot) => (
            <SlotCard
              key={slot.timeWindow}
              slot={slot}
              isSelected={selectedSlot?.timeWindow === slot.timeWindow}
              onSelect={onSelectSlot}
            />
          ))}
        </div>
      </div>

      <div className="space-y-3 pt-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white uppercase tracking-wider border-b border-white/5 pb-2">
          <Moon className="w-4 h-4 text-emerald-400" />
          <span>1.5-Hour Evening Prime Slots (Floodlit)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {primeSlots?.map((slot) => (
            <SlotCard
              key={slot.timeWindow}
              slot={slot}
              isSelected={selectedSlot?.timeWindow === slot.timeWindow}
              onSelect={onSelectSlot}
            />
          ))}
        </div>
      </div>
    </div>
  );
}