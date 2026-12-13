// Where the map pictures (tiles) come from – the same settings the mobile app has (mobile/src/constants/map.ts).
//
// OpenStreetMap's public tile server is meant for light use (https://operations.osmfoundation.org/policies/tiles/):
// fine for development and a small service, not for heavy traffic. To switch provider, set NEXT_PUBLIC_TILE_URL (a
// "{z}/{x}/{y}" template) and NEXT_PUBLIC_TILE_ATTRIBUTION before `npm run build` – nothing else changes. Whatever the
// provider, its credit line stays visible on the map.

export interface TileSettings {
  url: string;
  /** HTML, as Leaflet shows it. */
  attribution: string;
}

const OSM_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** The settings for the values given at build time. A custom credit line is shown as plain text, never as HTML. */
export function tileSettings(url: string | undefined, attribution: string | undefined): TileSettings {
  const customAttribution = attribution?.trim();
  return {
    url: url?.trim() || OSM_URL,
    attribution: customAttribution ? escapeHtml(customAttribution) : OSM_ATTRIBUTION,
  };
}
