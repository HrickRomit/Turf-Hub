import React, { useState, useEffect, useCallback } from 'react';
import { Clock, Lock, Unlock, Plus, Loader2, Tags, X, CheckCircle2 } from 'lucide-react';
import ownerApi from '../../api/ownerApi';
import DateSelector from '../booking/DateSelector';

export default function OwnerSchedulePanel({ turf, onRatesUpdated }) {
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');

  // Walk-in modal
  const [walkInSlot, setWalkInSlot] = useState(null);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');

  // Pitch rates form
  const [rates, setRates] = useState({
    hourlyRate: turf?.hourlyRate || 2500,
    offPeakHourlyRate: turf?.offPeakHourlyRate || 1800,
    advancePercentage: turf?.advancePercentage || 30,
  });
  const [savingRates, setSavingRates] = useState(false);
  const [rateMsg, setRateMsg] = useState('');

  useEffect(() => {
    if (turf) {
      setRates({
        hourlyRate: turf.hourlyRate || 2500,
        offPeakHourlyRate: turf.offPeakHourlyRate || 1800,
        advancePercentage: turf.advancePercentage || 30,
      });
    }
  }, [turf]);

  const loadSlots = useCallback(async () => {
    if (!turf?._id) return;
    setLoading(true);
    setError('');
    try {
      const res = await ownerApi.getTurfSlots(turf._id, selectedDate);
      setSlots(res.data?.slots || []);
    } catch (err) {
      setError(err.message || 'Failed to load daily schedule');
    } finally {
      setLoading(false);
    }
  }, [turf?._id, selectedDate]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const handleToggleBlock = async (slot) => {
    setBusyKey(slot.startTime);
    setError('');
    try {
      await ownerApi.toggleSlotBlock(turf._id, {
        slotDate: selectedDate,
        startTime: slot.startTime,
        endTime: slot.endTime,
        tier: slot.tier,
        price: slot.price,
      });
      await loadSlots();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyKey('');
    }
  };

  const handleCreateWalkIn = async (e) => {
    e.preventDefault();
    if (!walkInSlot) return;
    setBusyKey(walkInSlot.startTime);
    setError('');
    try {
      await ownerApi.createWalkIn(turf._id, {
        slotDate: selectedDate,
        startTime: walkInSlot.startTime,
        endTime: walkInSlot.endTime,
        tier: walkInSlot.tier,
        price: walkInSlot.price,
        walkInName,
        walkInPhone,
      });
      setWalkInSlot(null);
      setWalkInName('');
      setWalkInPhone('');
      await loadSlots();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveRates = async (e) => {
    e.preventDefault();
    setSavingRates(true);
    setRateMsg('');
    setError('');
    try {
      await ownerApi.updateRates(turf._id, rates);
      setRateMsg('Rates updated');
      if (onRatesUpdated) onRatesUpdated();
      await loadSlots();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRates(false);
    }
  };

  if (!turf) return null;

  return (
    <div className="space-y-6">
      {/* Date Strip */}
      <div className="rounded-3xl bg-[#07130F] border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-400" />
              <span>Daily Schedule &amp; 1.5-Hour Slots</span>
            </h2>
            <p className="text-xs text-slate-400">
              Block maintenance hours or add offline phone/counter walk-in bookings.
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
            {turf.name}
          </span>
        </div>

        <DateSelector selectedDate={selectedDate} onSelectDate={setSelectedDate} />

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-40 flex items-center justify-center text-emerald-400 gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading 12 daily slots...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {slots.map((slot) => {
              const isBooked = slot.status === 'BOOKED';
              const isBlocked = slot.status === 'BLOCKED';
              const isHeld = slot.status === 'HELD';
              const isAvailable = slot.status === 'AVAILABLE';

              return (
                <div
                  key={slot.startTime}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isBooked
                      ? 'bg-emerald-950/35 border-emerald-500/40'
                      : isBlocked
                        ? 'bg-rose-950/25 border-rose-500/35'
                        : isHeld
                          ? 'bg-amber-950/30 border-amber-500/40'
                          : 'bg-[#091511] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-white">{slot.timeWindow}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-200">
                      {slot.status}
                    </span>
                  </div>

                  <div className="text-xs">
                    {slot.booking ? (
                      <div className="text-emerald-300 font-semibold">
                        {slot.booking.isWalkIn ? 'Walk-In: ' : ''}
                        {slot.booking.playerName} ({slot.booking.bookingRef})
                      </div>
                    ) : (
                      <div className="text-slate-400">{slot.label}</div>
                    )}
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                      BDT {slot.price?.toLocaleString()} •{' '}
                      {slot.tier === 'PRIME_EVENING_FLOODLIT' ? 'Prime Floodlit' : 'Off-Peak'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {(isAvailable || isBlocked) && (
                      <button
                        disabled={busyKey === slot.startTime}
                        onClick={() => handleToggleBlock(slot)}
                        className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          isBlocked
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {isBlocked ? (
                          <>
                            <Unlock className="w-3 h-3" /> Unblock
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" /> Block
                          </>
                        )}
                      </button>
                    )}

                    {isAvailable && (
                      <button
                        onClick={() => setWalkInSlot(slot)}
                        className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Walk-In
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pitch Rates Editor */}
      <form
        onSubmit={handleSaveRates}
        className="rounded-3xl bg-[#07130F] border border-white/10 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Tags className="w-4 h-4 text-emerald-400" />
            <span>Pitch Pricing &amp; Advance Deposit</span>
          </h3>
          {rateMsg && (
            <span className="text-xs text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {rateMsg}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400 block">Prime Floodlit Rate (BDT)</span>
            <input
              type="number"
              min="500"
              value={rates.hourlyRate}
              onChange={(e) => setRates({ ...rates, hourlyRate: e.target.value })}
              className="w-full rounded-xl border border-white/10 bg-[#050B08] px-3 py-2 text-white outline-none focus:border-emerald-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Daytime Off-Peak Rate (BDT)</span>
            <input
              type="number"
              min="500"
              value={rates.offPeakHourlyRate}
              onChange={(e) => setRates({ ...rates, offPeakHourlyRate: e.target.value })}
              className="w-full rounded-xl border border-white/10 bg-[#050B08] px-3 py-2 text-white outline-none focus:border-emerald-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Advance Deposit (%)</span>
            <input
              type="number"
              min="10"
              max="100"
              value={rates.advancePercentage}
              onChange={(e) => setRates({ ...rates, advancePercentage: e.target.value })}
              className="w-full rounded-xl border border-white/10 bg-[#050B08] px-3 py-2 text-white outline-none focus:border-emerald-400"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={savingRates}
          className="px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
        >
          {savingRates ? 'Saving...' : 'Update Pitch Rates'}
        </button>
      </form>

      {/* Walk-In Modal */}
      {walkInSlot && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateWalkIn}
            className="w-full max-w-sm rounded-3xl bg-[#091510] border border-emerald-500/30 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Walk-In Booking ({walkInSlot.timeWindow})
              </h3>
              <button
                type="button"
                onClick={() => setWalkInSlot(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              required
              placeholder="Player / Team Name"
              value={walkInName}
              onChange={(e) => setWalkInName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#050B08] px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-400"
            />
            <input
              placeholder="Phone (optional)"
              value={walkInPhone}
              onChange={(e) => setWalkInPhone(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#050B08] px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-400"
            />

            <button
              type="submit"
              disabled={busyKey === walkInSlot.startTime}
              className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Confirm Walk-In (BDT {walkInSlot.price?.toLocaleString()})
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
