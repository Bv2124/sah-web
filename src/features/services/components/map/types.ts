export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Where a map opens before a place is chosen: the city the demo data is in (Coimbatore). Change it for another city –
 * it only decides the first view, never a saved location.
 */
export const DEFAULT_MAP_CENTER: LatLng = { lat: 11.0168, lng: 76.9558 };
