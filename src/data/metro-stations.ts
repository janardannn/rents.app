// Namma Metro (Bengaluru) stations, including the Pink Line opened 2026-11-14.
// Source: OpenStreetMap (railway=station + station=subway), © OpenStreetMap contributors, ODbL.
// Kept as JSON so scripts/demo-data.mjs can read the same list.
import stations from "./metro-stations.json";

export type MetroLine = "purple" | "green" | "yellow" | "pink";

export interface MetroStation {
  name: string;
  lines: MetroLine[];
  lng: number;
  lat: number;
}

export const METRO_LINE_COLORS: Record<MetroLine, string> = {
  purple: "#9b5de5",
  green: "#2ec27e",
  yellow: "#f5c211",
  pink: "#f15bb5",
};

export const METRO_STATIONS = stations as MetroStation[];
