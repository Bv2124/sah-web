"use client";

import dynamic from "next/dynamic";
import { SahLoader } from "@/components/common/sah-loader";

// Leaflet reads `window` as soon as it is imported, so the maps are loaded in the browser only, with a placeholder of
// the same size meanwhile (no layout jump). Import maps from here, never from ./leaflet-maps.

const Placeholder = ({ tall = false }: { tall?: boolean }) => (
  <div className={tall ? "flex h-80 w-full items-center justify-center rounded-lg border" : "flex h-72 w-full items-center justify-center rounded-lg border"}>
    <SahLoader size={72} label="Loading the map…" />
  </div>
);

/** A map with one pin; with `onPick`, clicking the map moves the pin. */
export const PinMap = dynamic(() => import("./leaflet-maps").then((module) => module.PinMapView), {
  ssr: false,
  loading: () => <Placeholder />,
});

/** The service address and the technician's latest position. */
export const LiveMap = dynamic(() => import("./leaflet-maps").then((module) => module.LiveMapView), {
  ssr: false,
  loading: () => <Placeholder tall />,
});

export { DEFAULT_MAP_CENTER, type LatLng } from "./types";
