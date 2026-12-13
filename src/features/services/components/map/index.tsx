"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// Leaflet reads `window` as soon as it is imported, so the maps are loaded in the browser only, with a placeholder of
// the same size meanwhile (no layout jump). Import maps from here, never from ./leaflet-maps.

const Placeholder = ({ tall = false }: { tall?: boolean }) => (
  <Skeleton className={tall ? "h-80 w-full rounded-lg" : "h-72 w-full rounded-lg"} aria-label="Loading the map" />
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
