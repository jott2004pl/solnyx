import { useEffect, useRef } from 'react';
import L from 'leaflet';

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export default function MiniMap({ lat, lng, theme, onPickLocation, locationName }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 11,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer(OSM_TILE_URL, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    markerRef.current = L.circleMarker([lat, lng], {
      radius: 8,
      color: '#fbbf24',
      weight: 3,
      fillColor: '#f59e0b',
      fillOpacity: 0.85,
    }).addTo(map);

    map.on('click', (e) => {
      if (onPickLocation) {
        onPickLocation(e.latlng.lat, e.latlng.lng);
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    mapRef.current.setView([lat, lng], mapRef.current.getZoom(), { animate: true });
    markerRef.current.setLatLng([lat, lng]);
    if (locationName) {
      const tip = document.createElement('span');
      tip.textContent = locationName;
      markerRef.current.bindTooltip(tip, { direction: 'top', offset: [0, -8] });
    }
  }, [lat, lng, locationName]);

  return (
    <div
      ref={containerRef}
      className={`mini-map-container ${theme === 'dark' ? 'dark-osm' : ''}`}
    />
  );
}
