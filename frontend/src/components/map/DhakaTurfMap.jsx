import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

const createTurfPinIcon = (price, isSelected) =>
  L.divIcon({
    className: 'custom-turf-pin',
    html: `<div style="
      background: ${isSelected ? '#10B981' : '#091510'};
      color: ${isSelected ? '#040706' : '#34D399'};
      border: 2px solid ${isSelected ? '#ffffff' : '#10B981'};
      padding: 3px 8px;
      border-radius: 9999px;
      font-weight: 800;
      font-size: 11px;
      line-height: 1.2;
      text-align: center;
      white-space: nowrap;
      box-shadow: 0 6px 16px rgba(0,0,0,0.65);
    ">৳${price}</div>`,
    iconSize: [64, 24],
    iconAnchor: [32, 12],
  });

export default function DhakaTurfMap({
  pins,
  selectedTurfId,
  onSelectPin,
  mapCenter,
  mapZoom,
  userGps,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const gpsLayerRef = useRef(null);
  const onSelectRef = useRef(onSelectPin);
  const hasCenteredRef = useRef(false);

  onSelectRef.current = onSelectPin;

  // Initialize Leaflet map (StrictMode-safe with complete cleanup)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: mapCenter || [23.8103, 90.4125],
      zoom: mapZoom || 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    gpsLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = setTimeout(() => map.invalidateSize(), 150);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(el);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      gpsLayerRef.current = null;
      hasCenteredRef.current = false;
    };
  }, []);

  // Pan/zoom map when selected zone or GPS changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapCenter) return;
    if (!hasCenteredRef.current) {
      hasCenteredRef.current = true;
      map.setView(mapCenter, mapZoom || 12);
      return;
    }
    map.flyTo(mapCenter, mapZoom || 13, { duration: 0.7 });
  }, [mapCenter?.[0], mapCenter?.[1], mapZoom]);

  // Render live turf price pins
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    pins.forEach((pin) => {
      const { lat, lng } = pin.coordinates || {};
      if (!lat || !lng) return;

      const marker = L.marker([lat, lng], {
        icon: createTurfPinIcon(pin.hourlyRate, pin._id === selectedTurfId),
      });

      const distHtml =
        typeof pin.distanceKm === 'number'
          ? `<div style="font-size:11px;font-weight:600;color:#0369a1;">${pin.distanceKm} km away</div>`
          : '';

      marker.bindPopup(`
        <div style="color:#0f172a;min-width:170px;line-height:1.4;">
          <div style="font-weight:700;font-size:12px;">${pin.name}</div>
          <div style="font-size:11px;color:#475569;">${pin.area} • ★ ${pin.ratingSummary?.average || 4.5}</div>
          <div style="font-weight:800;font-size:12px;color:#047857;margin-top:2px;">BDT ${pin.hourlyRate}/hr</div>
          ${distHtml}
        </div>
      `);

      marker.on('click', () => onSelectRef.current?.(pin._id));
      marker.addTo(layer);
    });
  }, [pins, selectedTurfId]);

  // Render user GPS blue marker
  useEffect(() => {
    const layer = gpsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (userGps?.lat && userGps?.lng) {
      L.circleMarker([userGps.lat, userGps.lng], {
        radius: 9,
        color: '#ffffff',
        fillColor: '#38BDF8',
        fillOpacity: 0.95,
        weight: 2.5,
      })
        .bindPopup('<div style="font-size:12px;font-weight:600;color:#0f172a;">Your Current GPS Location</div>')
        .addTo(layer);
    }
  }, [userGps]);

  return (
    <div className="w-full h-[460px] md:h-full min-h-[420px] rounded-2xl overflow-hidden border border-emerald-500/25 relative z-0 bg-[#0b1612]">
      <div ref={containerRef} style={{ width: '100%', height: '100%', minHeight: '420px' }} />
    </div>
  );
}
