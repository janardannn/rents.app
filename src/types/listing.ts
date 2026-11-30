export type PropertyType = "PG" | "FLAT" | "SHARED";
export type Furnishing = "FURNISHED" | "SEMI_FURNISHED" | "UNFURNISHED";
export type OwnerType = "INDIVIDUAL" | "BROKER";

/** Row returned by the map/search endpoints. */
export interface ListingResult {
  id: string;
  title: string;
  rent: number;
  deposit: number | null;
  maintenance: number | null;
  propertyType: PropertyType;
  furnishing: Furnishing;
  bedrooms: number | null;
  bathrooms: number | null;
  area: number | null;
  amenities: string[];
  /** House rules: subset of bachelors | couples | non_veg | pets | visitors. */
  allows: string[];
  /** PG only: MALE | FEMALE | ANY. */
  pgGender: string | null;
  /** CAUVERY | BOREWELL | TANKER | MIXED. */
  waterSource: string | null;
  /** FULL | PARTIAL | NONE. */
  powerBackup: string | null;
  address: string;
  images: string[];
  longitude: number;
  latitude: number;
  availableFrom: string | null;
  createdAt: string;
  ownerName: string;
  ownerType: OwnerType | null;
  nearestMetroName: string | null;
  nearestMetroWalkTime: number | null;
  /** Median rent of comparable listings (same type, same BHK for flats) within 3 km. */
  areaMedian: number | null;
  compCount: number;
  distance?: number;
}

export interface RentComps {
  n: number;
  p10: number | null;
  p25: number | null;
  median: number | null;
  p75: number | null;
  p90: number | null;
}

export interface ListingDetail extends ListingResult {
  description: string;
  floor: number | null;
  totalFloors: number | null;
  nearestMetroDistance: number | null;
  updatedAt: string;
  userId: string;
  ownerPhone: string | null;
  contactLocked: boolean;
  comps: RentComps;
  /** Renter reports by kind. */
  flags: { RENTED: number; FAKE: number; BROKER: number };
}
