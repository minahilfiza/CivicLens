// Interactive Leaflet + OpenStreetMap component for public markers and draggable report location picking.

import { useEffect } from 'react';
import L from 'leaflet';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { PAKISTAN_DEFAULT_CENTER, SEVERITY_LEVELS, STATUS_META } from '../../lib/constants/civic';
import { getMarkerColor } from '../../lib/logic/publicFilters';
import type { PublicCase } from '../../types/database';

// Use a crisp inline SVG marker icon so Leaflet works reliably without CDN PNG icon lookups.
const pinIcon = L.divIcon({
  className: 'civiclens-map-pin',
  html: `<div style="width:24px;height:24px;background:#F47721;border:3px solid #14243B;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 24],
});

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [center, map]);
  return null;
}

function PickerHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export function CivicMap({
  markers = [],
  center = PAKISTAN_DEFAULT_CENTER,
  zoom = 12,
  height = '420px',
  selectedPosition,
  onPickLocation,
}: {
  markers?: PublicCase[];
  center?: [number, number];
  zoom?: number;
  height?: string;
  selectedPosition?: [number, number] | null;
  onPickLocation?: (lat: number, lng: number) => void;
}) {
  return (
    <div className="w-full overflow-hidden rounded-xl border border-[#E2E7EE] bg-white" style={{ height }}>
      <MapContainer center={center} zoom={zoom} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Recenter center={center} />
        {onPickLocation && <PickerHandler onPick={onPickLocation} />}

        {selectedPosition && (
          <Marker
            position={selectedPosition}
            icon={pinIcon}
            draggable={Boolean(onPickLocation)}
            eventHandlers={
              onPickLocation
                ? {
                    dragend: (e) => {
                      const pos = (e.target as L.Marker).getLatLng();
                      onPickLocation(pos.lat, pos.lng);
                    },
                  }
                : undefined
            }
          >
            <Popup>
              <p className="text-xs font-semibold text-[#14243B]">Selected issue location</p>
              <p className="text-xs text-[#657184] tabular-nums">
                {selectedPosition[0].toFixed(5)}, {selectedPosition[1].toFixed(5)}
              </p>
            </Popup>
          </Marker>
        )}

        {markers.map((m) => (
          <CircleMarker
            key={m.id}
            center={[m.public_lat, m.public_lng]}
            radius={m.severity >= 4 ? 10 : 8}
            pathOptions={{
              color: '#FFFFFF',
              weight: 2,
              fillColor: getMarkerColor(m.severity, m.status),
              fillOpacity: 0.9,
            }}
          >
            <Popup>
              <div className="w-56 space-y-1.5 text-xs">
                {m.primary_photo_path && (
                  <img
                    src={m.primary_photo_path}
                    alt={m.title}
                    referrerPolicy="no-referrer"
                    className="h-24 w-full rounded object-cover"
                  />
                )}
                <p className="font-mono text-[11px] font-semibold text-[#657184]">{m.tracking_code}</p>
                <p className="font-semibold text-[#14243B]">{m.title}</p>
                <p className="text-[#657184]">
                  {m.category_name} · L{m.severity} {SEVERITY_LEVELS[m.severity]?.name}
                </p>
                <p className="text-[#657184]">
                  {m.area_name}, {m.city_name} · {STATUS_META[m.status]?.label ?? m.status}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[#657184] tabular-nums">{m.support_count} supporters</span>
                  <Link to={`/track/${m.tracking_code}`} className="font-semibold text-[#F47721] hover:underline">
                    View details
                  </Link>
                </div>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
