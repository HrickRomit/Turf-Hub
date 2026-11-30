import React from 'react';
import { Calendar } from 'lucide-react';

export default function DateSelector({ selectedDate, onSelectDate }) {
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().split('T')[0];
    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    const monthName = d.toLocaleDateString('en-US', { month: 'short' });
    const dayNum = d.getDate();
    return { iso, dayName, monthName, dayNum };
  });

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
        <Calendar className="w-3.5 h-3.5 text-emerald-400" />
        Select Match Date (7-Day Schedule)
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {dates.map((item) => {
          const isSelected = item.iso === selectedDate;
          return (
            <button
              key={item.iso}
              type="button"
              onClick={() => onSelectDate(item.iso)}
              className={`min-w-[84px] py-2.5 px-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center shrink-0 ${isSelected
                ? 'bg-emerald-400 border-emerald-300 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.35)] scale-105'
                : 'bg-[#091510] border-white/10 text-slate-300 hover:text-white'
                }`}
            >
              <span className="text-[10px] uppercase font-bold tracking-wider">{item.dayName}</span>
              <span className="text-base font-black font-display leading-tight my-0.5">{item.dayNum}</span>
              <span className="text-[10px] font-medium">{item.monthName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}