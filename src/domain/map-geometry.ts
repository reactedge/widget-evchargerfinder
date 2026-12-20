import type { ChargingStation, LatLng } from "./ev-charger.types.ts";

export interface StationBounds { readonly minLat: number; readonly maxLat: number; readonly minLng: number; readonly maxLng: number }

export function getStationBounds(stations: readonly ChargingStation[], center: LatLng): StationBounds {
  let latHalfSpan = 0.05;
  let lngHalfSpan = 0.08;
  for (const station of stations) {
    latHalfSpan = Math.max(latHalfSpan, Math.abs(station.lat - center.lat));
    lngHalfSpan = Math.max(lngHalfSpan, Math.abs(station.lng - center.lng));
  }
  return {
    minLat: center.lat - latHalfSpan,
    maxLat: center.lat + latHalfSpan,
    minLng: center.lng - lngHalfSpan,
    maxLng: center.lng + lngHalfSpan,
  };
}
