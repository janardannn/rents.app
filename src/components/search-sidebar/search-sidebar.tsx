"use client";

import { useForm, Controller } from "react-hook-form";
import * as Slider from "@radix-ui/react-slider";
import Logo from "@/components/logo";
import ListingCard from "@/components/listing-card/listing-card";
import UserMenu from "@/components/user-menu";
import type { ListingResult } from "@/types/listing";

import dynamic from "next/dynamic";
const SearchBox = dynamic(
    () => import("@mapbox/search-js-react").then(mod => mod.SearchBox),
    { ssr: false }
);

export interface SearchFilters {
    location: string;
    lat: number;
    lng: number;
    propertyType: string[];
    ownerType: string[];
    furnishing: string[];
    bedrooms: number | null;
    sortBy: string;
    minRent: number;
    maxRent: number;
}

interface FormValues {
    location: string;
    coords: { lat: number; lng: number } | null;
    pg: boolean;
    flat: boolean;
    shared: boolean;
    ownerOwner: boolean;
    ownerBroker: boolean;
    furnished: boolean;
    semiFurnished: boolean;
    unfurnished: boolean;
    bedrooms: string;
    sortBy: string;
    budget: [number, number];
}

interface SearchSidebarProps {
    initialFilters: SearchFilters;
    onFiltersChange: (filters: SearchFilters) => void;
    listings?: ListingResult[];
    onListingClick?: (listing: ListingResult) => void;
}

export default function SearchSidebar({ initialFilters, onFiltersChange, listings = [], onListingClick }: SearchSidebarProps) {
    const { register, handleSubmit, control, watch, setValue } = useForm<FormValues>({
        defaultValues: {
            location: initialFilters.location,
            coords: { lat: initialFilters.lat, lng: initialFilters.lng },
            pg: initialFilters.propertyType.includes("PG"),
            flat: initialFilters.propertyType.includes("FLAT"),
            shared: initialFilters.propertyType.includes("SHARED"),
            ownerOwner: initialFilters.ownerType.includes("INDIVIDUAL"),
            ownerBroker: initialFilters.ownerType.includes("BROKER"),
            furnished: initialFilters.furnishing.includes("FURNISHED"),
            semiFurnished: initialFilters.furnishing.includes("SEMI_FURNISHED"),
            unfurnished: initialFilters.furnishing.includes("UNFURNISHED"),
            bedrooms: initialFilters.bedrooms ? String(initialFilters.bedrooms) : "",
            sortBy: initialFilters.sortBy || "distance",
            budget: [initialFilters.minRent, initialFilters.maxRent],
        },
    });

    const budgetValues = watch("budget");

    const onSubmit = (data: FormValues) => {
        if (!data.coords) return;

        const types: string[] = [];
        if (data.pg) types.push("PG");
        if (data.flat) types.push("FLAT");
        if (data.shared) types.push("SHARED");

        const owners: string[] = [];
        if (data.ownerOwner) owners.push("INDIVIDUAL");
        if (data.ownerBroker) owners.push("BROKER");

        const furn: string[] = [];
        if (data.furnished) furn.push("FURNISHED");
        if (data.semiFurnished) furn.push("SEMI_FURNISHED");
        if (data.unfurnished) furn.push("UNFURNISHED");

        onFiltersChange({
            location: data.location,
            lat: data.coords.lat,
            lng: data.coords.lng,
            propertyType: types,
            ownerType: owners,
            furnishing: furn,
            bedrooms: data.bedrooms ? Number(data.bedrooms) : null,
            sortBy: data.sortBy,
            minRent: data.budget[0],
            maxRent: data.budget[1],
        });
    };

    const activeFilterCount = [
        watch("pg"), watch("flat"), watch("shared"),
        watch("ownerOwner"), watch("ownerBroker"),
        watch("furnished"), watch("semiFurnished"), watch("unfurnished"),
        watch("bedrooms"),
    ].filter(Boolean).length;

    return (
        <div className="h-full flex flex-col bg-white">
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-100 shrink-0 flex items-center justify-between bg-white">
                <Logo height={90} width={90} />
                <UserMenu variant="inline" />
            </div>

            <div className="flex-1 overflow-y-auto">
                {/* Filters Form */}
                <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-5">
                    {/* Location */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">Location</label>
                        <SearchBox
                            accessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN as string}
                            value={initialFilters.location}
                            onRetrieve={(result) => {
                                const feature = result.features[0];
                                setValue("location", feature.properties.full_address);
                                setValue("coords", {
                                    lng: feature.geometry.coordinates[0],
                                    lat: feature.geometry.coordinates[1],
                                });
                            }}
                            options={{ language: "en", country: "IN" }}
                        />
                    </div>

                    {/* Property Type */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Property Type</label>
                        <div className="flex flex-wrap gap-2">
                            {[
                                { key: "pg" as const, label: "PG" },
                                { key: "flat" as const, label: "Flat" },
                                { key: "shared" as const, label: "Shared" },
                            ].map((item) => (
                                <label
                                    key={item.key}
                                    className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 cursor-pointer hover:border-slate-300 transition-all has-[:checked]:border-primary has-[:checked]:bg-primary-light"
                                >
                                    <input type="checkbox" {...register(item.key)} className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary" />
                                    <span className="text-sm text-slate-700">{item.label}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* Furnishing */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Furnishing</label>
                        <div className="flex flex-wrap gap-2">
                            {[
                                { key: "furnished" as const, label: "Furnished" },
                                { key: "semiFurnished" as const, label: "Semi" },
                                { key: "unfurnished" as const, label: "Unfurnished" },
                            ].map((item) => (
                                <label
                                    key={item.key}
                                    className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 cursor-pointer hover:border-slate-300 transition-all has-[:checked]:border-primary has-[:checked]:bg-primary-light"
                                >
                                    <input type="checkbox" {...register(item.key)} className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary" />
                                    <span className="text-sm text-slate-700">{item.label}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* BHK */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">BHK</label>
                        <select {...register("bedrooms")} className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all">
                            <option value="">Any</option>
                            <option value="1">1 BHK</option>
                            <option value="2">2 BHK</option>
                            <option value="3">3 BHK</option>
                            <option value="4">4 BHK</option>
                            <option value="5">5+ BHK</option>
                        </select>
                    </div>

                    {/* Owner Type */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Posted By</label>
                        <div className="flex flex-wrap gap-2">
                            {[
                                { key: "ownerOwner" as const, label: "Owner" },
                                { key: "ownerBroker" as const, label: "Broker" },
                            ].map((item) => (
                                <label
                                    key={item.key}
                                    className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 cursor-pointer hover:border-slate-300 transition-all has-[:checked]:border-primary has-[:checked]:bg-primary-light"
                                >
                                    <input type="checkbox" {...register(item.key)} className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary" />
                                    <span className="text-sm text-slate-700">{item.label}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* Budget */}
                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <label className="text-sm font-medium text-slate-700">Budget</label>
                            <span className="text-sm font-semibold text-slate-900">
                                ₹{budgetValues[0].toLocaleString("en-IN")} — ₹{budgetValues[1].toLocaleString("en-IN")}
                            </span>
                        </div>
                        <Controller
                            name="budget"
                            control={control}
                            render={({ field }) => (
                                <Slider.Root
                                    className="relative flex items-center select-none touch-none w-full h-5"
                                    value={field.value}
                                    onValueChange={field.onChange}
                                    min={1000}
                                    max={100000}
                                    step={500}
                                >
                                    <Slider.Track className="bg-slate-200 relative grow rounded-full h-[3px]">
                                        <Slider.Range className="absolute bg-primary rounded-full h-full" />
                                    </Slider.Track>
                                    <Slider.Thumb className="block w-5 h-5 bg-white border border-slate-200 shadow-md rounded-full hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary cursor-grab active:cursor-grabbing" />
                                    <Slider.Thumb className="block w-5 h-5 bg-white border border-slate-200 shadow-md rounded-full hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary cursor-grab active:cursor-grabbing" />
                                </Slider.Root>
                            )}
                        />
                    </div>

                    {/* Sort & CTA */}
                    <div className="flex gap-3">
                        <div className="flex-1">
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">Sort By</label>
                            <select {...register("sortBy")} className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all">
                                <option value="distance">Nearest</option>
                                <option value="price_asc">Price: Low to High</option>
                                <option value="price_desc">Price: High to Low</option>
                                <option value="newest">Newest First</option>
                            </select>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="w-full py-2.5 text-sm font-medium text-white bg-primary rounded-xl hover:bg-primary-dark transition-colors shadow-sm shadow-primary/20"
                    >
                        {activeFilterCount > 0 ? `Update Search (${activeFilterCount} filters)` : "Update Search"}
                    </button>
                </form>

                {/* Results */}
                {listings.length > 0 && (
                    <div className="border-t border-slate-100">
                        <div className="px-4 py-3 flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-900">{listings.length} Properties</h3>
                            <span className="text-xs text-slate-400">Scroll to explore</span>
                        </div>
                        <div className="px-4 pb-4 space-y-3">
                            {listings.map(listing => (
                                <ListingCard
                                    key={listing.id}
                                    listing={listing}
                                    onClick={(l) => onListingClick?.(l)}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {listings.length === 0 && (
                    <div className="px-4 py-12 text-center">
                        <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center mx-auto mb-3">
                            <svg className="w-8 h-8 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                        <p className="text-sm font-medium text-slate-500">No properties found</p>
                        <p className="text-xs text-slate-400 mt-1">Try adjusting your filters</p>
                    </div>
                )}
            </div>
        </div>
    );
}
