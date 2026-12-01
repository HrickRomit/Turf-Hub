import React, { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  QrCode,
  ShieldCheck,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import HoldTimer from '../../components/booking/HoldTimer';
import bookingApi from '../../api/bookingApi';

export default function CheckoutPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { turf, selectedSlot, selectedDate } = state || {};

  const [submitting, setSubmitting] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState('');

  if (!turf || !selectedSlot?.slotHoldId) {
    return (
      <div className="min-h-screen bg-[#050B08] flex flex-col items-center justify-center text-slate-300 gap-4 p-6">
        <p className="text-sm text-amber-300">No active slot hold found. Please pick a slot first.</p>
        <Link
          to="/turfs"
          className="px-5 py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-bold text-xs"
        >
          Explore Dhaka Turfs
        </Link>
      </div>
    );
  }

  const dueAtVenue =
    selectedSlot.dueAtVenue ?? selectedSlot.price - (selectedSlot.advanceAmount || 0);

  const handleConfirm = async () => {
    setError('');
    setSubmitting(true);
    try {
      await bookingApi.confirmBooking(selectedSlot.slotHoldId);
      navigate('/my-bookings', { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to confirm booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050B08] text-slate-100 pb-16">
      <header className="sticky top-0 z-40 bg-[#07110C]/90 backdrop-blur-xl border-b border-emerald-500/20 px-4 sm:px-8 py-3.5">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link
            to={`/turfs/${turf._id}/book`}
            className="text-xs font-semibold text-slate-300 hover:text-emerald-400 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Change Slot
          </Link>
          {selectedSlot.lockedUntil && (
            <HoldTimer expiresAt={selectedSlot.lockedUntil} onExpire={() => setExpired(true)} />
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-8 pt-8 space-y-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
            Booking Confirmation
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white font-display mt-1">
            Review &amp; Generate QR Pass
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Confirm your held slot to generate your entry QR pass for the venue.
          </p>
        </div>

        <section className="rounded-3xl bg-[#091510] border border-emerald-500/30 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-lg font-bold text-white">{turf.name}</h2>
              <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                {turf.address}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold w-fit">
              {turf.area}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5 flex items-center gap-3">
              <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <span className="text-slate-400 block">Match Date</span>
                <span className="font-bold text-white">{selectedDate}</span>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5 flex items-center gap-3">
              <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <span className="text-slate-400 block">Time Window (1.5 hrs)</span>
                <span className="font-bold text-white font-mono">{selectedSlot.timeWindow}</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#050B08] border border-white/10 space-y-2 text-xs">
            <div className="flex justify-between text-slate-300">
              <span>Total Slot Fee</span>
              <span className="font-mono font-bold text-white">
                BDT {selectedSlot.price?.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Advance Share ({turf.advancePercentage || 30}%)</span>
              <span className="font-mono font-bold text-emerald-400">
                BDT {selectedSlot.advanceAmount?.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-white/10 text-sm">
              <span className="font-semibold text-white">Payable at Venue</span>
              <span className="font-mono font-black text-amber-300">
                BDT {dueAtVenue?.toLocaleString()}
              </span>
            </div>
          </div>

          {expired && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Your 10-minute slot hold expired. Please select a slot again.</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={handleConfirm}
            disabled={submitting || expired}
            className="w-full py-3.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <QrCode className="w-4 h-4" />
                <span>Confirm Booking &amp; Generate QR Pass</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Instant booking confirmation (online payment step skipped for now).</span>
          </p>
        </section>
      </main>
    </div>
  );
}
