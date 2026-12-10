import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

const escapeHtml = (value) =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function MapPreview({
  center = [23.8103, 90.4125],
  zoom = 12,
  markers = [],
  onSelectCoordinates,
  className = 'h-96 w-full',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onSelectCoordinates) return undefined;

    const handleClick = (e) => {
      onSelectCoordinates([
        Number(e.latlng.lng.toFixed(6)),
        Number(e.latlng.lat.toFixed(6)),
      ]);
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [onSelectCoordinates]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    markers.forEach((marker) => {
      if (!Number.isFinite(marker.lat) || !Number.isFinite(marker.lng)
        || marker.lat < -90 || marker.lat > 90 || marker.lng < -180 || marker.lng > 180) return;

      const popupHtml = `
        <div style="min-width:180px;">
          <div style="font-weight:700;font-size:13px;color:#0f172a;">${escapeHtml(marker.title || 'Property')}</div>
          ${
            marker.subtitle
              ? `<div style="font-size:12px;color:#475569;margin-top:2px;">${escapeHtml(marker.subtitle)}</div>`
              : ''
          }
          ${
            marker.id
              ? `<a href="/properties/${escapeHtml(marker.id)}" style="display:inline-block;margin-top:8px;font-size:12px;font-weight:600;color:#1d4ed8;text-decoration:none;">View Property Details &rarr;</a>`
              : ''
          }
        </div>
      `;

      L.circleMarker([marker.lat, marker.lng], {
        radius: 9,
        color: '#0f2557',
        fillColor: '#2563eb',
        fillOpacity: 0.9,
        weight: 2,
      })
        .addTo(group)
        .bindPopup(popupHtml);
    });

    const validMarkers = markers.filter((marker) => Number.isFinite(marker.lat) && Number.isFinite(marker.lng)
      && marker.lat >= -90 && marker.lat <= 90 && marker.lng >= -180 && marker.lng <= 180);
    if (validMarkers.length === 1) {
      map.setView([validMarkers[0].lat, validMarkers[0].lng], zoom);
    } else if (validMarkers.length > 1) {
      const bounds = L.latLngBounds(validMarkers.map((m) => [m.lat, m.lng]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    } else {
      map.setView(center, zoom);
    }
  }, [markers, center, zoom]);

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${
        onSelectCoordinates ? 'cursor-crosshair' : ''
      } ${className}`}
    />
  );
}
