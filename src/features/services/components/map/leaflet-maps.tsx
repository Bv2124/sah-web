"use client";

// The maps themselves. Leaflet needs `window`, so this file is only ever loaded in the browser – import the wrappers in
// ./index.tsx instead (next/dynamic with ssr: false). The tiles' credit line must stay visible (see ./tiles.ts).
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { tileSettings } from "./tiles";
import type { LatLng } from "./types";

// Written out in full so Next.js can put the build-time values in (it does not see through destructuring).
const TILES = tileSettings(process.env.NEXT_PUBLIC_TILE_URL, process.env.NEXT_PUBLIC_TILE_ATTRIBUTION);

// Brand colours (globals.css): teal for the technician, ink for the address.
const INK = "#34503f";
const TEAL = "#4f6f5d";

/** Keeps a point in view when it changes from outside the map (typed into the boxes, or a new live position). */
function FollowPoint({ point }: { point: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (point && !map.getBounds().contains([point.lat, point.lng])) map.panTo([point.lat, point.lng]);
  }, [map, point]);
  return null;
}

function PickOnClick({ onPick }: { onPick: (point: LatLng) => void }) {
  useMapEvents({
    click: (event) => onPick({ lat: round(event.latlng.lat), lng: round(event.latlng.lng) }),
  });
  return null;
}

/** 6 decimal places is about 10 cm – more would be noise. */
const round = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * Next keeps a page you leave hidden rather than removing it, and a Leaflet map can't be hidden and picked up again: it
 * throws when the page comes back. So the map is taken down on the way out and a new one built on return.
 */
function WhileShown({ className, children }: { className: string; children: ReactNode }) {
  // Counts showings; negative while hidden. The box's ref is attached each time the page is shown and released on leaving.
  const [shown, setShown] = useState(0);
  const box = useCallback(() => {
    setShown((previous) => Math.abs(previous) + 1);
    return () => setShown((previous) => -Math.abs(previous));
  }, []);
  return (
    <div ref={box}>
      {shown > 0 ? <div key={shown}>{children}</div> : <div className={className} />}
    </div>
  );
}

export function PinMapView({ point, fallback, onPick, label }: { point: LatLng | null; fallback: LatLng; onPick?: (point: LatLng) => void; label: string }) {
  const start = point ?? fallback;
  return (
    <WhileShown className="h-72 w-full rounded-lg border">
      <MapContainer center={[start.lat, start.lng]} zoom={point ? 15 : 12} className="h-72 w-full rounded-lg border" aria-label={label}>
        <TileLayer url={TILES.url} attribution={TILES.attribution} />
        {point ? (
          <CircleMarker center={[point.lat, point.lng]} radius={10} pathOptions={{ color: INK, fillColor: INK, fillOpacity: 0.5, weight: 3 }}>
            <Tooltip>The service address</Tooltip>
          </CircleMarker>
        ) : null}
        {onPick ? <PickOnClick onPick={onPick} /> : null}
        <FollowPoint point={point} />
      </MapContainer>
    </WhileShown>
  );
}

export function LiveMapView({ address, technician }: { address: LatLng; technician: (LatLng & { accuracy: number | null }) | null }) {
  const start = technician ?? address;
  return (
    <WhileShown className="h-80 w-full rounded-lg border">
      <MapContainer center={[start.lat, start.lng]} zoom={14} className="h-80 w-full rounded-lg border" aria-label="Map of the technician and the service address">
        <TileLayer url={TILES.url} attribution={TILES.attribution} />
        <CircleMarker center={[address.lat, address.lng]} radius={9} pathOptions={{ color: INK, fillColor: "#ffffff", fillOpacity: 1, weight: 3 }}>
          <Tooltip>The service address</Tooltip>
        </CircleMarker>
        {technician ? (
          <>
            {technician.accuracy ? (
              <Circle center={[technician.lat, technician.lng]} radius={technician.accuracy} pathOptions={{ color: TEAL, weight: 1, fillOpacity: 0.12 }} />
            ) : null}
            <CircleMarker center={[technician.lat, technician.lng]} radius={9} pathOptions={{ color: TEAL, fillColor: TEAL, fillOpacity: 0.9, weight: 3 }}>
              <Tooltip>The technician</Tooltip>
            </CircleMarker>
          </>
        ) : null}
        <FollowPoint point={technician} />
      </MapContainer>
    </WhileShown>
  );
}
