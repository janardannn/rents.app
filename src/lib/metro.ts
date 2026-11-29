import { METRO_STATIONS, type MetroStation } from "@/data/metro-stations";
import { haversine } from "@/lib/geo";

export interface NearestMetro {
  station: MetroStation;
  distance: number; // metres, straight line
  walkMinutes: number;
}

/** Walking estimate: 80 m/min with a 1.3x detour factor for the street network. */
export function walkMinutesFor(distance: number): number {
  return Math.max(1, Math.round((distance * 1.3) / 80));
}

export function nearestMetro(lng: number, lat: number): NearestMetro {
  let best = METRO_STATIONS[0];
  let bestD = Infinity;
  for (const s of METRO_STATIONS) {
    const d = haversine([lng, lat], [s.lng, s.lat]);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return { station: best, distance: Math.round(bestD), walkMinutes: walkMinutesFor(bestD) };
}

/** Station name -> station, for colouring the line badge of a stored nearestMetroName. */
export const STATION_BY_NAME = new Map(METRO_STATIONS.map(s => [s.name, s]));
