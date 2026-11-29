"use client";

import Logo from "@/components/logo";
import MapComponent from "@/components/map/map";
import SearchButton from "@/components/search-modal/search-button";
import SearchModal from "@/components/search-modal/search-modal";
import UserMenu from "@/components/user-menu";
import type { SearchModalType } from "@/types/search-modal-type";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();

  const handleApplyFilters = (data: SearchModalType) => {
    if (!data.placeDetails?.coords) return;

    const params = new URLSearchParams();
    params.set("lat", String(data.placeDetails.coords.lat));
    params.set("lng", String(data.placeDetails.coords.lng));
    params.set("location", data.location);

    const types: string[] = [];
    if (data.propertyType.pg) types.push("PG");
    if (data.propertyType.flat) types.push("FLAT");
    if (data.propertyType.shared) types.push("SHARED");
    if (types.length) params.set("propertyType", types.join(","));

    const owners: string[] = [];
    if (data.ownerType.owner) owners.push("INDIVIDUAL");
    if (data.ownerType.broker) owners.push("BROKER");
    if (owners.length) params.set("ownerType", owners.join(","));

    params.set("minRent", String(data.budget[0]));
    params.set("maxRent", String(data.budget[1]));

    router.push(`/search?${params.toString()}`);
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      {/* Map Background */}
      <div className="absolute inset-0">
        <MapComponent />
      </div>

      {/* Subtle gradient overlay for readability */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(15,23,42,0.75)_0%,_rgba(15,23,42,0.45)_40%,_rgba(15,23,42,0.15)_100%)] pointer-events-none" />

      {/* User Menu */}
      <UserMenu variant="floating" />

      {/* Center Content */}
      <div className="relative z-10 flex flex-col justify-center items-center h-full pointer-events-none px-4">
        <div className="pointer-events-none mb-2">
          <Logo height={180} width={180} />
        </div>

        <h1 className="text-white/90 text-lg md:text-xl font-medium tracking-wide mb-8 text-center pointer-events-none">
          Find your perfect PG, flat, or shared room
        </h1>

        <div className="flex flex-col items-center w-full max-w-xl pointer-events-auto">
          <SearchModal onApplyFilters={handleApplyFilters} />
          <SearchButton />
        </div>
      </div>
    </main>
  );
}
