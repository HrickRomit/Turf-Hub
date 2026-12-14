import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  MapPin, Star, Navigation, ExternalLink, Clock, ShieldCheck,
  Phone, CheckCircle2, Loader2, ArrowLeft, X, Calendar
} from 'lucide-react';
import turfApi from '../../api/turfApi';
import { useAuth } from '../../context/AuthContext';
import MapFilterBar from '../../components/map/MapFilterBar';
import TurfCard from '../../components/map/TurfCard';
import DhakaTurfMap from '../../components/map/DhakaTurfMap';

export default function TurfDiscoveryPage() {
  const { user } = useAuth();
  const [urlParams] = useSearchParams();
  const initialArea = urlParams.get('area') || 'all';

  const [zones, setZones] = useState([]);
  const [turfs, setTurfs] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState('');

  // Filters & GPS State
  const [search, setSearch] = useState('');
  const [selectedArea, setSelectedArea] = useState(initialArea);
  const [pitchFormat, setPitchFormat] = useState('all');
  const [userGps, setUserGps] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');

  // Map viewport & mobile toggle
  const [mapCenter, setMapCenter] = useState([23.8103, 90.4125]);
  const [mapZoom, setMapZoom] = useState(12);
  const [viewMode, setViewMode] = useState('map'); // 'list' | 'map' on mobile

  // Real-time Selected Turf Detail fetched from GET /api/v1/turfs/:id
  const [selectedTurfId, setSelectedTurfId] = useState(null);
  const [selectedTurfDetail, setSelectedTurfDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Load 25 Dhaka zones on mount
  useEffect(() => {
    turfApi
      .getDhakaZones()
      .then((res) => {
        const list = res.data?.zones || [];
        setZones(list);
        if (initialArea !== 'all') {
          const match = list.find((z) => z.name === initialArea);
          if (match?.coordinates) {
            setMapCenter([match.coordinates[1], match.coordinates[0]]);
            setMapZoom(14);
          }
        }
      })
      .catch(() => {});
  }, [initialArea]);

  // Fetch turfs whenever search, filters, or GPS change
  const fetchTurfs = useCallback(async () => {
    setLoadingList(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (selectedArea !== 'all') params.area = selectedArea;
      if (pitchFormat !== 'all') params.pitchFormat = pitchFormat;
      if (userGps) {
        params.lat = userGps.lat;
        params.lng = userGps.lng;
      }

      const res = await turfApi.getTurfs(params);
      setTurfs(res.data?.turfs || []);
    } catch (err) {
      setError(err.message || 'Could not load turfs from backend');
    } finally {
      setLoadingList(false);
    }
  }, [search, selectedArea, pitchFormat, userGps]);

  useEffect(() => {
    const timer = setTimeout(fetchTurfs, 250);
    return () => clearTimeout(timer);
  }, [fetchTurfs]);

  // Jump map center when a Dhaka zone is chosen
  const handleAreaChange = (areaName) => {
    setSelectedArea(areaName);
    if (areaName === 'all') {
      setMapCenter([23.8103, 90.4125]);
      setMapZoom(12);
      return;
    }
    const found = zones.find((z) => z.name === areaName);
    if (found?.coordinates) {
      const [lng, lat] = found.coordinates;
      setMapCenter([lat, lng]);
      setMapZoom(14);
    }
  };

  // Browser GPS Geolocation
  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserGps(coords);
        setMapCenter([coords.lat, coords.lng]);
        setMapZoom(13);
        setGpsLoading(false);
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? 'Location permission denied. Allow GPS in your browser or pick a Dhaka zone.'
            : 'Unable to detect GPS coordinates right now.'
        );
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Real-time fetch when user clicks ANY pin or turf card
  const handleSelectTurf = async (turfId) => {
    setSelectedTurfId(turfId);
    setLoadingDetail(true);
    try {
      const params = userGps ? { lat: userGps.lat, lng: userGps.lng } : {};
      const res = await turfApi.getTurfById(turfId, params);
      const turfData = res.data?.turf;
      setSelectedTurfDetail(turfData);
      if (turfData?.coordinates?.lat && turfData?.coordinates?.lng) {
        setMapCenter([turfData.coordinates.lat, turfData.coordinates.lng]);
        setMapZoom(14);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050B08] text-slate-100 flex flex-col">
      {/* Compact Header */}
      <header className="sticky top-0 z-40 bg-[#07110C]/90 backdrop-blur-xl border-b border-emerald-500/20 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="font-display text-xl font-black text-white">
              Turf<span className="text-emerald-400">Hub</span>
            </Link>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
              Dhaka GPS Discovery
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link to="/" className="text-slate-300 hover:text-white flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Home
            </Link>
            {user?.role === 'CUSTOMER' && (
              <Link
                to="/my-bookings"
                className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300"
              >
                My Bookings
              </Link>
            )}
            {(user?.role === 'TURF_OWNER' || user?.role === 'ADMIN') && (
              <Link
                to="/owner/dashboard"
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200"
              >
                Owner Portal
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 space-y-4">
        <MapFilterBar
          search={search}
          onSearchChange={setSearch}
          selectedArea={selectedArea}
          onAreaChange={handleAreaChange}
          pitchFormat={pitchFormat}
          onPitchFormatChange={setPitchFormat}
          zones={zones}
          gpsActive={Boolean(userGps)}
          gpsLoading={gpsLoading}
          onUseGps={handleUseGps}
          onClearGps={() => setUserGps(null)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          resultCount={turfs.length}
        />

        {(gpsError || error) && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
            {gpsError || error}
          </div>
        )}

        {/* Split Layout: Left Scrollable Turfs List + Right Interactive Map & Live Detail Card */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:h-[calc(100vh-230px)] min-h-[540px]">
          {/* List Pane */}
          <div
            className={`md:col-span-5 overflow-y-auto pr-1 space-y-3 ${
              viewMode === 'map' ? 'hidden md:block' : 'block'
            }`}
          >
            {loadingList ? (
              <div className="h-48 flex items-center justify-center text-emerald-400 text-sm gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Querying Dhaka turfs from MongoDB...</span>
              </div>
            ) : turfs.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#091510] border border-white/10 text-center text-sm text-slate-400">
                No turfs match your filter. Try clearing search or selecting All Dhaka Zones.
              </div>
            ) : (
              turfs.map((turf) => (
                <TurfCard
                  key={turf._id}
                  turf={turf}
                  isSelected={turf._id === selectedTurfId}
                  onSelect={handleSelectTurf}
                />
              ))
            )}
          </div>

          {/* Map + Live Selected Field Preview Drawer */}
          <div
            className={`md:col-span-7 relative flex flex-col gap-3 h-full min-h-[460px] ${
              viewMode === 'list' ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="flex-1 min-h-[340px] h-full">
              <DhakaTurfMap
                pins={turfs}
                selectedTurfId={selectedTurfId}
                onSelectPin={handleSelectTurf}
                mapCenter={mapCenter}
                mapZoom={mapZoom}
                userGps={userGps}
              />
            </div>

            {/* Live Detail Card fetched in real time when user clicks any field/pin */}
            {(loadingDetail || selectedTurfDetail) && (
              <div className="rounded-2xl bg-[#091510]/95 border border-emerald-500/40 p-4 backdrop-blur-2xl shadow-2xl">
                {loadingDetail ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-400 py-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Fetching live venue profile from backend...</span>
                  </div>
                ) : (
                  selectedTurfDetail && (
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-white">
                              {selectedTurfDetail.name}
                            </h3>
                            <span className="text-xs font-bold text-amber-400 flex items-center gap-0.5">
                              <Star className="w-3.5 h-3.5 fill-amber-400" />
                              {selectedTurfDetail.ratingSummary?.average} ({selectedTurfDetail.ratingSummary?.reviewCount})
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                            {selectedTurfDetail.address}
                            {typeof selectedTurfDetail.distanceKm === 'number' && (
                              <span className="text-emerald-300 font-mono font-bold">
                                • {selectedTurfDetail.distanceKm} km away
                              </span>
                            )}
                          </p>
                        </div>

                        <button
                          onClick={() => {
                            setSelectedTurfDetail(null);
                            setSelectedTurfId(null);
                          }}
                          className="p-1 rounded-lg bg-white/5 text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="p-2 rounded-xl bg-[#050B08] border border-white/5">
                          <span className="text-[10px] text-slate-400 block">Dimensions</span>
                          <span className="font-semibold text-white">{selectedTurfDetail.dimensions}</span>
                        </div>
                        <div className="p-2 rounded-xl bg-[#050B08] border border-white/5">
                          <span className="text-[10px] text-slate-400 block">Peak Rate</span>
                          <span className="font-bold text-emerald-400">
                            BDT {selectedTurfDetail.hourlyRate}/hr
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-[#050B08] border border-white/5">
                          <span className="text-[10px] text-slate-400 block">Off-Peak Rate</span>
                          <span className="font-semibold text-slate-200">
                            BDT {selectedTurfDetail.offPeakHourlyRate}/hr
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-[#050B08] border border-white/5">
                          <span className="text-[10px] text-slate-400 block">Advance (30%)</span>
                          <span className="font-bold text-amber-300">
                            BDT {selectedTurfDetail.advanceAmount}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                          {selectedTurfDetail.ownerId?.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3 text-emerald-400" />
                              {selectedTurfDetail.ownerId.phone}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-emerald-400" />
                            {selectedTurfDetail.operatingHours?.openTime} – {selectedTurfDetail.operatingHours?.closeTime}
                          </span>
                          <span className="flex items-center gap-1 text-emerald-300">
                            <ShieldCheck className="w-3 h-3" />
                            {selectedTurfDetail.amenities?.length || 0} amenities
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <a
                            href={selectedTurfDetail.googleMapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1"
                          >
                            <Navigation className="w-3.5 h-3.5 text-sky-400" />
                            Directions
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <Link
                            to={`/turfs/${selectedTurfDetail._id}`}
                            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1"
                          >
                            Overview
                          </Link>
                          <Link
                            to={`/turfs/${selectedTurfDetail._id}/book`}
                            className="px-4 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-[0_0_15px_rgba(16,185,129,0.3)]"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            Book Slot
                          </Link>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
