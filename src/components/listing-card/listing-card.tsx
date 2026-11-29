"use client";

import type { ListingResult } from "@/types/listing";

interface ListingCardProps {
    listing: ListingResult;
    onClick: (listing: ListingResult) => void;
}

const propertyTypeLabel: Record<string, string> = {
    PG: "PG",
    FLAT: "Flat",
    SHARED: "Shared",
};

const furnishingLabel: Record<string, string> = {
    FURNISHED: "Furnished",
    SEMI_FURNISHED: "Semi",
    UNFURNISHED: "Unfurnished",
};

export default function ListingCard({ listing, onClick }: ListingCardProps) {
    const details: string[] = [];
    if (listing.bedrooms) details.push(`${listing.bedrooms} BHK`);
    if (listing.area) details.push(`${listing.area} sqft`);
    if (listing.furnishing) details.push(furnishingLabel[listing.furnishing] || listing.furnishing);

    return (
        <div
            onClick={() => onClick(listing)}
            className="group flex gap-3 p-3 rounded-xl hover:bg-slate-50 cursor-pointer transition-all border border-slate-100 hover:border-slate-200 hover:shadow-sm"
        >
            {/* Image */}
            <div className="shrink-0">
                {listing.images?.[0] ? (
                    <img
                        src={listing.images[0]}
                        alt={listing.title}
                        className="w-20 h-20 rounded-lg object-cover group-hover:scale-[1.02] transition-transform"
                    />
                ) : (
                    <div className="w-20 h-20 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a2.25 2.25 0 002.25-2.25V6a2.25 2.25 0 00-2.25-2.25H3.75A2.25 2.25 0 001.5 6v12a2.25 2.25 0 002.25 2.25z" />
                        </svg>
                    </div>
                )}
            </div>

            {/* Content */}
            <div className="flex flex-col justify-between min-w-0 flex-1 py-0.5">
                <div>
                    <h4 className="text-sm font-semibold text-slate-900 truncate group-hover:text-primary transition-colors">{listing.title}</h4>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{listing.address}</p>
                    {details.length > 0 && (
                        <p className="text-xs text-slate-400 mt-1">{details.join(" · ")}</p>
                    )}
                </div>
                <div className="flex items-center justify-between mt-1">
                    <span className="text-sm font-bold text-primary">₹{listing.rent.toLocaleString("en-IN")}<span className="text-xs font-normal text-slate-400">/mo</span></span>
                    <span className="text-xs text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded-md">
                        {propertyTypeLabel[listing.propertyType] || listing.propertyType}
                    </span>
                </div>
            </div>
        </div>
    );
}
