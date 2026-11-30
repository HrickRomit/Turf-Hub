import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Clock, Lock, ArrowRight, Loader2, MapPin, AlertCircle } from 'lucide-react';
import turfApi from '../../api/turfApi';
import slotApi from '../../api/slotApi';
import DateSelector from '../../components/booking/DateSelector';
import SlotGrid from '../../components/booking/SlotGrid';
import HoldTimer from '../../components/booking/HoldTimer';

const getSessionId = () => {
  let sid = localStorage.getItem('turfhub_session_id');
  if (!sid) {
    sid = `SESSION-${Date.now()}`;
    localStorage.setItem('turfhub_session_id', sid);
  }
  return sid;
};

export default function SlotBookingPage() {
  const { id: turfId } = useParams();
  const navigate = useNavigate();
  const sessionId = getSessionId();

  const [turf, setTurf] = useState(null);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [daytimeSlots, setDaytimeSlots] = useState([]);
  const [primeSlots, setPrimeSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [holding, setHolding] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    turfApi.getTurfById(turfId).then((res) => setTurf(res.data?.turf));
  }, [turfId]);

  const loadSlots = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await slotApi.getTurfSlots({ turfId, date: selectedDate, sessionId });
      setDaytimeSlots(res.data?.daytimeSlots || []);
      setPrimeSlots(res.data?.primeSlots || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [turfId, selectedDate, sessionId]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const handleSelectSlot = async (slot) => {
    setError('');
    setSelectedSlot(slot);
    setHolding(true);
    try {
      const res = await slotApi.holdSlot({
        turfId,
        slotDate: selectedDate,
        startTime: slot.startTime,
        endTime: slot.endTime,
        sessionId,
        tier: slot.tier,
        price: slot.price,
        advanceAmount: slot.advanceAmount,
      });
      if (res?.data) {
        setSelectedSlot({
          ...slot,
          ...res.data,
        });
      }
      loadSlots();
    } catch (err) {
      setError(err.message || 'Slot hold conflict');
      setSelectedSlot(null);
      loadSlots();
    } finally {
      setHolding(false);
    }
  };

  const handleProceed = () => {
    if (!selectedSlot) return;
    navigate('/checkout', { state: { turf, selectedSlot, selectedDate } });
  };

  return (
    <div className="min-h-screen bg-[#050B08] text-slate-100 pb-32">
      <header className="sticky top-0 z-40 bg-[#07110C]/90 backdrop-blur-xl border-b border-emerald-500/20 px-4 sm:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link to={`/turfs/${turfId}`} className="text-xs text-slate-300 hover:text-emerald-400 flex items-center gap-1.5">
            <ArrowLeft className="w-4 h-4" /> Back | {turf?.name}
          </Link>
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            Advance: {turf?.advancePercentage || 30}%
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        <div>
          <h1 className="text-2xl font-black text-white">{turf?.name}</h1>
          <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            {turf?.address} • {turf?.dimensions}
          </p>
        </div>

        <DateSelector selectedDate={selectedDate} onSelectDate={setSelectedDate} />

        {error && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-48 flex items-center justify-center text-emerald-400 text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading 1.5-hour slot schedule...</span>
          </div>
        ) : (
          <SlotGrid
            daytimeSlots={daytimeSlots}
            primeSlots={primeSlots}
            selectedSlot={selectedSlot}
            onSelectSlot={handleSelectSlot}
          />
        )}
      </main>

      {/* Sticky Bottom Drawer */}
      {selectedSlot && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-[#07130d]/95 border-t border-emerald-500/30 p-4 sm:p-5 backdrop-blur-2xl">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-white text-base">
                  {selectedDate} | {selectedSlot.timeWindow}
                </span>
                {selectedSlot.lockedUntil && (
                  <HoldTimer
                    expiresAt={selectedSlot.lockedUntil}
                    onExpire={() => {
                      setSelectedSlot(null);
                      loadSlots();
                    }}
                  />
                )}
              </div>
              <p className="text-xs text-slate-300">
                Advance Deposit: <strong className="text-emerald-400">BDT {selectedSlot.advanceAmount}</strong>{' '}
                <span className="text-slate-400">(Total: BDT {selectedSlot.price})</span>
              </p>
            </div>

            <button
              onClick={handleProceed}
              disabled={holding}
              className="px-6 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center gap-2"
            >
              {holding ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Hold &amp; Proceed to Booking</span>}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}