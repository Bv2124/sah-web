"use client";

// The maps themselves. Leaflet needs `window`, so this file is only ever loaded in the browser – import the wrappers in
// ./index.tsx instead (next/dynamic with ssr: false). The tiles' credit line must stay visible (see ./tiles.ts).
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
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

export function PinMapView({ point, fallback, onPick, label }: { point: LatLng | null; fallback: LatLng; onPick?: (point: LatLng) => void; label: string }) {
  const start = point ?? fallback;
  return (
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
  );
}

export function LiveMapView({ address, technician }: { address: LatLng; technician: (LatLng & { accuracy: number | null }) | null }) {
  const start = technician ?? address;
  return (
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
  );
}
