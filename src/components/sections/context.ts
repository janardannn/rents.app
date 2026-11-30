import type { Anchor } from "@/lib/anchors";
import type { Bounds, LngLat } from "@/lib/geo";

/** The left-column sections of the app. */
export type SectionId = "homes" | "ledger" | "streets" | "shortlist";

/**
 * Everything a section can ask of the shell (atlas.tsx). Sections own their own data
 * fetching and UI; the shell owns the map, camera and click-to-pick mode.
 */
export interface SectionCtx {
  /** Current map viewport: [west, south, east, north]. Null until the map reports. */
  bounds: Bounds | null;
  anchors: Anchor[];
  isDesktop: boolean;
  signedIn: boolean;
  userName: string | null;
  /** Ask the user to click the map; a banner shows `prompt`. Esc cancels. */
  requestPick: (prompt: string, onPick: (p: LngLat) => void) => void;
  flyTo: (p: LngLat, zoom?: number) => void;
  /**
   * Hand this section's points to the map. Feature property conventions:
   *  - "notes":   { id, category: NoteCategory, upvotes: number }
   *  - "reports": { id, outcome: "FULL" | "PARTIAL" | "NONE" | "NOT_YET" | null, rent: number }
   *  - "visits":  a LineString feature (the route) plus Point features { id, order: 1..n, label }
   *               for each stop; order 0 is the start point.
   */
  setLayer: (layer: "notes" | "reports" | "visits", fc: GeoJSON.FeatureCollection | null) => void;
  /** Id of the note/report the user clicked on the map (or picked in the list). */
  focusedId: string | null;
  setFocusedId: (id: string | null) => void;
  openListing: (id: string) => void;
  /** Fit the camera to [west, south, east, north]. */
  fitBounds: (b: Bounds) => void;
}

export const NOTE_CATEGORIES = ["WATER", "POWER", "FLOOD", "SAFETY", "NOISE", "FOOD", "GREEN", "TRANSIT", "TIP", "QUESTION"] as const;
export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

export const NOTE_META: Record<NoteCategory, { label: string; color: string; prompt: string }> = {
  WATER: { label: "Water", color: "#2b59c3", prompt: "Supply, tankers, borewell, hardness" },
  POWER: { label: "Power", color: "#c98a10", prompt: "Cuts, backup, voltage" },
  FLOOD: { label: "Flooding", color: "#0f8b8d", prompt: "Waterlogging, underpasses, basements" },
  SAFETY: { label: "Safety", color: "#7a3fa0", prompt: "Lighting, late nights, dogs" },
  NOISE: { label: "Noise", color: "#857d72", prompt: "Construction, traffic, flight path" },
  FOOD: { label: "Food", color: "#b5651d", prompt: "Darshinis, markets, delivery" },
  GREEN: { label: "Green", color: "#1e7a50", prompt: "Parks, lakes, trees" },
  TRANSIT: { label: "Transit", color: "#1b1916", prompt: "Metro, buses, autos" },
  TIP: { label: "Tip", color: "#e2492f", prompt: "What you wish you'd known" },
  QUESTION: { label: "Question", color: "#e2492f", prompt: "Ask people who live here" },
};

export const OUTCOME_META = {
  FULL: { label: "Got it all back", color: "#1e7a50" },
  PARTIAL: { label: "Partly deducted", color: "#c98a10" },
  NONE: { label: "Nothing returned", color: "#e2492f" },
  NOT_YET: { label: "Still living there", color: "#857d72" },
} as const;
