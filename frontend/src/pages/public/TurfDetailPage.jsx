import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, MapPin, Star, Navigation, ExternalLink, Clock,
  Phone, CheckCircle2, ShieldCheck, Loader2, User, Calendar
} from 'lucide-react';
import turfApi from '../../api/turfApi';

const formatAmenity = (code) =>
  code
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

export default function TurfDetailPage() {
  const { id } = useParams();
  const [turf, setTurf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadDetail = async () => {
      setLoading(true);
      try {
        const res = await turfApi.getTurfById(id);
        if (active) setTurf(res.data?.turf);
      } catch (err) {
        if (active) setError(err.message || 'Turf not found');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050B08] flex items-center justify-center text-emerald-400 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span>Loading real-time turf details...</span>
      </div>
    );
  }

  if (error || !turf) {
    return (
      <div className="min-h-screen bg-[#050B08] flex flex-col items-center justify-center text-slate-300 gap-4 p-4">
        <p className="text-amber-300 text-sm">{error || 'Venue not found'}</p>
        <Link
          to="/turfs"
          className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
        >
          Back to Dhaka Map
        </Link>
      </div>
    );
  }

  const heroImg = turf.images?.find((i) => i.isHero)?.url || turf.images?.[0]?.url;

  return (
    <div className="min-h-screen bg-[#050B08] text-slate-100 pb-16">
      <header className="sticky top-0 z-40 bg-[#07110C]/90 backdrop-blur-xl border-b border-emerald-500/20 px-4 sm:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link
            to="/turfs"
            className="text-xs font-semibold text-slate-300 hover:text-emerald-400 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Map &amp; Discovery
          </Link>
          <span className="font-display text-lg font-black text-white">
            Turf<span className="text-emerald-400">Hub</span>
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {/* Hero Photo */}
        <div className="relative h-64 sm:h-80 rounded-3xl overflow-hidden border border-white/10 bg-slate-900">
          {heroImg && <img src={heroImg} alt={turf.name} className="w-full h-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-[#050B08] via-black/30 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">
                {turf.area}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-white font-display mt-2">
                {turf.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 flex items-center gap-1.5 mt-1">
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                {turf.address}
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-xl border border-amber-500/30 text-amber-400 font-bold text-sm w-fit">
              <Star className="w-4 h-4 fill-amber-400" />
              <span>{turf.ratingSummary?.average}</span>
              <span className="text-xs text-slate-400 font-normal">
                ({turf.ratingSummary?.reviewCount} reviews)
              </span>
            </div>
          </div>
        </div>

        {/* Details & Pricing Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <section className="rounded-3xl bg-[#091510] border border-white/10 p-6 space-y-3">
              <h2 className="text-base font-bold text-white">About This Arena</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{turf.description}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-[#050B08] border border-white/5">
                  <span className="text-slate-400 block">Dimensions</span>
                  <span className="font-bold text-white">{turf.dimensions}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#050B08] border border-white/5">
                  <span className="text-slate-400 block">Surface</span>
                  <span className="font-bold text-white">{turf.surface}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#050B08] border border-white/5">
                  <span className="text-slate-400 block">Hours</span>
                  <span className="font-bold text-emerald-400">
                    {turf.operatingHours?.openTime} – {turf.operatingHours?.closeTime}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-3xl bg-[#091510] border border-white/10 p-6 space-y-3">
              <h2 className="text-base font-bold text-white">Verified Amenities &amp; Formats</h2>
              <div className="flex flex-wrap gap-2">
                {(turf.pitchFormats || []).map((f) => (
                  <span
                    key={f}
                    className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold"
                  >
                    {f}
                  </span>
                ))}
                {(turf.amenities || []).map((a) => (
                  <span
                    key={a}
                    className="px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-200 text-xs flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    {formatAmenity(a)}
                  </span>
                ))}
              </div>
            </section>
          </div>

          {/* Right Sidebar: Rates, Owner & Google Maps */}
          <aside className="rounded-3xl bg-[#091510] border border-emerald-500/30 p-6 space-y-4 h-fit">
            <div>
              <span className="text-xs text-slate-400">Peak Evening Floodlit Rate</span>
              <div className="text-2xl font-black text-emerald-400 font-display">
                BDT {turf.hourlyRate?.toLocaleString()}
                <span className="text-xs font-normal text-slate-400"> / slot</span>
              </div>
              <div className="text-xs text-slate-400 mt-0.5 font-mono">
                Daytime Off-Peak: BDT {turf.offPeakHourlyRate?.toLocaleString()}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Advance Deposit ({turf.advancePercentage}%):</span>
                <span className="font-bold text-amber-300 font-mono">BDT {turf.advanceAmount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Due at Venue:</span>
                <span className="font-semibold text-white font-mono">BDT {turf.dueAtVenue}</span>
              </div>
            </div>

            {turf.ownerId && (
              <div className="p-3.5 rounded-2xl bg-[#050B08] border border-white/5 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
                  <User className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{turf.ownerId.fullName}</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-400 font-mono">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{turf.ownerId.phone}</span>
                </div>
              </div>
            )}

            <a
              href={turf.googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-all"
            >
              <Navigation className="w-4 h-4 text-sky-400" />
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <Link
              to={`/turfs/${turf._id}/book`}
              className="w-full py-3.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.35)] transition-all cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              <span>Select Date &amp; Book Slots →</span>
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}
