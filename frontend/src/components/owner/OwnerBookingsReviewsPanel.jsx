import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  Loader2,
  Flag,
  MessageSquare,
  Calendar,
} from 'lucide-react';
import ownerApi from '../../api/ownerApi';

export default function OwnerBookingsReviewsPanel({ turf, onUpdated }) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [replyText, setReplyText] = useState({});

  const loadData = useCallback(async () => {
    if (!turf?._id) return;
    setLoading(true);
    setError('');
    try {
      const res = await ownerApi.getBookingsAndReviews(turf._id, statusFilter);
      setBookings(res.data?.bookings || []);
      setReviews(res.data?.reviews || []);
    } catch (err) {
      setError(err.message || 'Failed to load bookings and reviews');
    } finally {
      setLoading(false);
    }
  }, [turf?._id, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (bookingId, status) => {
    try {
      await ownerApi.updateBookingStatus(bookingId, status);
      await loadData();
      if (onUpdated) onUpdated();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFlagReview = async (review) => {
    try {
      await ownerApi.updateReview(review._id, { isFlagged: !review.isFlagged });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSendReply = async (reviewId) => {
    const text = replyText[reviewId];
    if (!text?.trim()) return;
    try {
      await ownerApi.updateReview(reviewId, { ownerReply: text });
      setReplyText((prev) => ({ ...prev, [reviewId]: '' }));
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!turf) return null;

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* Bookings List */}
      <section className="rounded-3xl bg-[#07130F] border border-white/10 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/5">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-400" />
            <span>Booking List ({turf.name})</span>
          </h2>
          <div className="flex items-center gap-1.5 text-xs">
            {['ALL', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-xl font-bold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-32 flex items-center justify-center text-emerald-400 gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading bookings...</span>
          </div>
        ) : bookings.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No bookings match this filter.</p>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <div
                key={b._id}
                className="p-4 rounded-2xl bg-[#091511] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-emerald-400">{b.bookingRef}</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold">
                      {b.status}
                    </span>
                    {b.isWalkIn && (
                      <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                        WALK-IN
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-white">
                    {b.isWalkIn ? b.walkInName : b.customerId?.fullName || 'Customer'}{' '}
                    <span className="text-slate-400 font-normal">
                      {b.isWalkIn ? b.walkInPhone : b.customerId?.phone}
                    </span>
                  </div>
                  <div className="text-slate-400">
                    {b.slotDate} • {b.startTime} – {b.endTime} •{' '}
                    <strong className="text-white">BDT {b.totalPrice?.toLocaleString()}</strong>
                  </div>
                </div>

                {b.status === 'CONFIRMED' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleStatusChange(b._id, 'COMPLETED')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                    </button>
                    <button
                      onClick={() => handleStatusChange(b._id, 'CANCELLED')}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Verified Customer Reviews Feed */}
      <section className="rounded-3xl bg-[#07130F] border border-white/10 p-6 space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2 pb-3 border-b border-white/5">
          <Sparkles className="w-5 h-5 text-yellow-400" />
          <span>Verified Customer Reviews</span>
        </h2>

        {reviews.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No reviews submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <div
                key={r._id}
                className="p-4 rounded-2xl bg-[#091511] border border-white/10 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">
                    {r.customerId?.fullName || 'Player'}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-yellow-400 font-mono font-bold">★ {r.rating}/5</span>
                    <button
                      onClick={() => handleFlagReview(r)}
                      className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer ${
                        r.isFlagged
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Flag className="w-3 h-3" /> {r.isFlagged ? 'Flagged' : 'Flag'}
                    </button>
                  </div>
                </div>

                {r.comment && <p className="text-slate-300 italic">&quot;{r.comment}&quot;</p>}

                {r.ownerReply ? (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-200">
                    <strong>Owner Reply:</strong> {r.ownerReply}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      placeholder="Write a reply..."
                      value={replyText[r._id] || ''}
                      onChange={(e) =>
                        setReplyText((prev) => ({ ...prev, [r._id]: e.target.value }))
                      }
                      className="flex-1 rounded-xl border border-white/10 bg-[#050B08] px-3 py-1.5 text-white outline-none focus:border-emerald-400"
                    />
                    <button
                      onClick={() => handleSendReply(r._id)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-400 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3" /> Reply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
