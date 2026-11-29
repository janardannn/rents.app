export const TYPE_LABEL: Record<string, string> = {
  PG: "PG",
  FLAT: "Flat",
  SHARED: "Shared room",
};

export const FURNISHING_LABEL: Record<string, string> = {
  FURNISHED: "Furnished",
  SEMI_FURNISHED: "Semi-furnished",
  UNFURNISHED: "Unfurnished",
};

export const OWNER_LABEL: Record<string, string> = {
  INDIVIDUAL: "Owner",
  BROKER: "Broker",
};

export function rupees(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function trim1(n: number): string {
  const s = n.toFixed(1);
  return s.endsWith(".0") ? s.slice(0, -2) : s;
}

/** Compact Indian price: ₹8.5k, ₹26k, ₹1.2L */
export function shortRupees(n: number): string {
  if (n >= 100000) return `₹${trim1(n / 100000)}L`;
  if (n >= 1000) return `₹${trim1(n / 1000)}k`;
  return `₹${Math.round(n)}`;
}

export function relativeDays(dateStr: string | Date): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  if (diff <= 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff < 30) return `${diff} days ago`;
  const months = Math.floor(diff / 30);
  return months === 1 ? "a month ago" : `${months} months ago`;
}

export function availability(dateStr: string | null): string {
  if (!dateStr) return "Ready to move in";
  const d = new Date(dateStr);
  if (d.getTime() <= Date.now()) return "Ready to move in";
  return `From ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}

export function minutes(m: number): string {
  if (m < 60) return `${Math.round(m)} min`;
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function km(meters: number): string {
  return meters < 1000 ? `${Math.round(meters)} m` : `${trim1(meters / 1000)} km`;
}
