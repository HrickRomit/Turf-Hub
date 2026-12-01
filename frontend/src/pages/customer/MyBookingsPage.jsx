import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Calendar,
  MapPin,
  Star,
  CheckCircle2,
  Loader2,
  X,
  MessageSquare,
  Compass,
  Ticket,
  User,
} from 'lucide-react';
import bookingApi from '../../api/bookingApi';
import { useAuth } from '../../context/AuthContext';

export default function MyBookingsPage() {
  const { user, logout } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('bookings');

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingApi.getMyBookings();
      setBookings(res.data?.bookings || []);
    } catch (err) {
      setError(err.message || 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    try {
      await bookingApi.submitReview(reviewTarget._id, { rating, comment });
      setReviewTarget(null);
      setComment('');
      setRating(5);
      loadBookings();
    } catch (err) {
      setError(err.message || 'Could not submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050B08] text-slate-100 pb-16">
      {/* Header + Proposal Pic 3 Top Tabs (Discover | Bookings | Profile) */}
      <header className="sticky top-0 z-40 bg-[#07110C]/90 backdrop-blur-xl border-b border-emerald-500/20 px-4 sm:px-8 py-3.5">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="font-display text-xl font-black text-white">
            Turf<span className="text-emerald-400">Hub</span>{' '}
            <span className="text-xs font-semibold text-emerald-400">Dhaka</span>
          </Link>

          <nav className="flex items-center gap-1.5 bg-[#050B08] p-1 rounded-xl border border-white/10 text-xs font-semibold">
            <Link
              to="/turfs"
              className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-white flex items-center gap-1.5"
            >
              <Compass className="w-3.5 h-3.5" /> Discover
            </Link>
            <button
              onClick={() => setActiveTab('bookings')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'bookings'
                  ? 'bg-emerald-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" /> Bookings
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-emerald-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" /> Profile
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {activeTab === 'profile' ? (
          <section className="rounded-3xl bg-[#091510] border border-emerald-500/30 p-6 space-y-4">
            <h1 className="text-xl font-black text-white">Player Profile</h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5">
                <span className="text-slate-400 block">Full Name</span>
                <span className="font-bold text-white text-sm">{user?.fullName}</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5">
                <span className="text-slate-400 block">Email / Username</span>
                <span className="font-bold text-white text-sm">{user?.email}</span>
              </div>
              {user?.phone && (
                <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5">
                  <span className="text-slate-400 block">Phone</span>
                  <span className="font-bold text-white text-sm font-mono">{user.phone}</span>
                </div>
              )}
              <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5">
                <span className="text-slate-400 block">Total Bookings</span>
                <span className="font-bold text-emerald-400 text-sm">{bookings.length}</span>
              </div>
            </div>
            <button
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer"
            >
              Log out
            </button>
          </section>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-black text-white font-display">
                  My Bookings &amp; Confirmations
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Show your QR pass at the turf counter before kickoff.
                </p>
              </div>
              <Link
                to="/turfs"
                className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs"
              >
                + Book Another
              </Link>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                {error}
              </div>
            )}

            {loading ? (
              <div className="h-48 flex items-center justify-center text-emerald-400 gap-2 text-xs">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Loading your match passes...</span>
              </div>
            ) : bookings.length === 0 ? (
              <div className="rounded-3xl bg-[#091510] border border-white/10 p-10 text-center space-y-3">
                <p className="text-sm text-slate-300">You have no bookings yet.</p>
                <Link
                  to="/turfs"
                  className="inline-block px-5 py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-bold text-xs"
                >
                  Find a Turf in Dhaka
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {bookings.map((b) => (
                  <article
                    key={b._id}
                    className="rounded-3xl bg-[#091510] border border-emerald-500/30 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5"
                  >
                    <div className="space-y-3 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-black flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> {b.status}
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-300">
                          {b.bookingRef}
                        </span>
                      </div>

                      <div>
                        <h2 className="text-lg font-bold text-white">
                          {b.turfId?.name || 'Turf Arena'}
                        </h2>
                        <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          {b.turfId?.address || b.turfId?.area}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 pt-1">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                          <strong className="text-white">{b.slotDate}</strong> • {b.startTime} –{' '}
                          {b.endTime}
                        </span>
                        <span className="font-mono text-amber-300 font-semibold">
                          Total: BDT {b.totalPrice?.toLocaleString()} (Venue Due: BDT{' '}
                          {b.dueAmountAtVenue?.toLocaleString()})
                        </span>
                      </div>

                      <div className="pt-1">
                        {b.review ? (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span>Rated {b.review.rating}/5</span>
                            {b.review.comment && (
                              <span className="text-slate-300 font-normal">
                                — "{b.review.comment}"
                              </span>
                            )}
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setReviewTarget(b);
                              setRating(5);
                              setComment('');
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Review Turf</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Scannable QR Pass */}
                    <div className="flex flex-col items-center gap-1.5 self-center sm:self-auto shrink-0">
                      <div className="p-2.5 rounded-2xl bg-white shadow-lg">
                        <QRCodeSVG value={b.qrPayload || b.bookingRef} size={112} level="M" />
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">
                        Scan at Counter
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md rounded-3xl bg-[#091510] border border-emerald-500/30 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Review {reviewTarget.turfId?.name}
              </h3>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was the pitch surface, floodlights, and staff?"
              className="w-full rounded-xl border border-white/10 bg-[#050B08] p-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-400"
            />

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {submittingReview ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
