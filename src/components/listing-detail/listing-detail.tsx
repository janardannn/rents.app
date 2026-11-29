"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ListingDetail as ListingDetailType } from "@/types/listing-detail";

interface ListingDetailProps {
    listingId: string | null;
    onClose: () => void;
    onLoaded?: (detail: ListingDetailType) => void;
}

const propertyTypeLabel: Record<string, string> = {
    PG: "PG",
    FLAT: "Flat",
    SHARED: "Shared Room",
};

const furnishingLabel: Record<string, string> = {
    FURNISHED: "Furnished",
    SEMI_FURNISHED: "Semi-Furnished",
    UNFURNISHED: "Unfurnished",
};

const ownerTypeLabel: Record<string, string> = {
    INDIVIDUAL: "Owner",
    BROKER: "Broker",
};

function ChevronLeft({ className = "w-5 h-5" }: { className?: string }) {
    return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
    );
}

function ChevronRight({ className = "w-5 h-5" }: { className?: string }) {
    return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
        </svg>
    );
}

function daysAgo(dateStr: string): string {
    const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
    if (diff === 0) return "Today";
    if (diff === 1) return "Yesterday";
    if (diff < 30) return `${diff}d ago`;
    const months = Math.floor(diff / 30);
    return months === 1 ? "1 month ago" : `${months} months ago`;
}

function Divider() {
    return <div className="mx-5 my-4 border-t border-slate-100" />;
}

export default function ListingDetailPanel({ listingId, onClose, onLoaded }: ListingDetailProps) {
    const [detail, setDetail] = useState<ListingDetailType | null>(null);
    const [loading, setLoading] = useState(false);
    const [imageIndex, setImageIndex] = useState(0);
    const [lightbox, setLightbox] = useState(false);
    const [copied, setCopied] = useState(false);

    const handleShare = () => {
        const url = new URL(window.location.href);
        url.searchParams.set("listing", listingId!);
        navigator.clipboard.writeText(url.toString()).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    useEffect(() => {
        if (!listingId) {
            setDetail(null);
            return;
        }

        setLoading(true);
        setImageIndex(0);

        fetch(`/api/listings/${listingId}`)
            .then(res => res.json())
            .then(data => { setDetail(data); onLoaded?.(data); })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, [listingId]);

    const images = detail?.images || [];
    const isOpen = !!listingId;

    useEffect(() => {
        if (!lightbox) return;
        const handler = (e: KeyboardEvent) => {
            if (e.key === "Escape") setLightbox(false);
            if (e.key === "ArrowLeft") setImageIndex(i => (i - 1 + images.length) % images.length);
            if (e.key === "ArrowRight") setImageIndex(i => (i + 1) % images.length);
        };
        window.addEventListener("keydown", handler);
        return () => window.removeEventListener("keydown", handler);
    }, [lightbox, images.length]);

    const totalMonthly = detail ? detail.rent + (detail.maintenance || 0) : 0;

    return (
        <div
            className={`absolute top-3 right-3 bottom-3 w-[45%] min-w-[480px] max-w-[760px] bg-white rounded-2xl z-40 flex flex-col transition-all duration-300 shadow-2xl border border-slate-100 ${isOpen ? "translate-x-0 opacity-100" : "translate-x-[calc(100%+16px)] opacity-0 pointer-events-none"}`}
        >
            {loading ? (
                <div className="flex items-center justify-center flex-1">
                    <div className="w-10 h-10 border-[3px] border-slate-100 border-t-primary rounded-full animate-spin" />
                </div>
            ) : detail ? (
                <>
                    {/* Scrollable content */}
                    <div className="flex-1 overflow-y-auto rounded-t-2xl">
                        {/* Image Gallery */}
                        <div className="relative">
                            {images.length > 0 ? (
                                <>
                                    <img
                                        src={images[imageIndex]}
                                        alt={detail.title}
                                        onClick={() => setLightbox(true)}
                                        className="w-full h-60 object-cover rounded-t-2xl cursor-zoom-in"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/20 rounded-t-2xl pointer-events-none" />

                                    {images.length > 1 && (
                                        <>
                                            <button
                                                onClick={() => setImageIndex(i => (i - 1 + images.length) % images.length)}
                                                className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 backdrop-blur-sm text-white rounded-full w-8 h-8 flex items-center justify-center cursor-pointer transition-colors"
                                            >
                                                <ChevronLeft className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => setImageIndex(i => (i + 1) % images.length)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 backdrop-blur-sm text-white rounded-full w-8 h-8 flex items-center justify-center cursor-pointer transition-colors"
                                            >
                                                <ChevronRight className="w-4 h-4" />
                                            </button>
                                            <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex gap-1.5">
                                                {images.map((_, i) => (
                                                    <button
                                                        key={i}
                                                        onClick={() => setImageIndex(i)}
                                                        className={`h-1.5 rounded-full transition-all cursor-pointer ${i === imageIndex ? "bg-white w-5" : "bg-white/40 w-1.5"}`}
                                                    />
                                                ))}
                                            </div>
                                        </>
                                    )}

                                    {/* Title overlay */}
                                    <div className="absolute bottom-0 left-0 right-0 px-5 pb-3">
                                        <h2 className="text-lg font-bold text-white leading-tight drop-shadow-sm truncate">{detail.title}</h2>
                                        <p className="text-sm text-white/80 mt-0.5 truncate">{detail.address}</p>
                                    </div>

                                    {/* Actions */}
                                    <div className="absolute top-3 right-3 flex gap-2 z-10">
                                        <button
                                            onClick={handleShare}
                                            className="bg-black/30 hover:bg-black/50 backdrop-blur-sm rounded-full w-8 h-8 flex items-center justify-center text-white cursor-pointer transition-colors"
                                            title="Copy link"
                                        >
                                            {copied ? (
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                </svg>
                                            ) : (
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                                                </svg>
                                            )}
                                        </button>
                                        <button
                                            onClick={onClose}
                                            className="bg-black/30 hover:bg-black/50 backdrop-blur-sm rounded-full w-8 h-8 flex items-center justify-center text-white cursor-pointer transition-colors"
                                        >
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                            </svg>
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="w-full h-32 bg-slate-50 rounded-t-2xl flex items-center justify-center text-slate-300 text-sm relative">
                                    <div className="flex flex-col items-center gap-2">
                                        <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a2.25 2.25 0 002.25-2.25V6a2.25 2.25 0 00-2.25-2.25H3.75A2.25 2.25 0 001.5 6v12a2.25 2.25 0 002.25 2.25z" />
                                        </svg>
                                        No images
                                    </div>
                                    <div className="absolute top-3 right-3 flex gap-2">
                                        <button onClick={handleShare} className="bg-slate-200 hover:bg-slate-300 rounded-full w-8 h-8 flex items-center justify-center text-slate-500 cursor-pointer transition-colors" title="Copy link">
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
                                        </button>
                                        <button onClick={onClose} className="bg-slate-200 hover:bg-slate-300 rounded-full w-8 h-8 flex items-center justify-center text-slate-500 cursor-pointer transition-colors">
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Price & Meta */}
                        <div className="px-5 pt-4 flex items-center justify-between">
                            <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-bold text-slate-900">₹{detail.rent.toLocaleString("en-IN")}</span>
                                <span className="text-sm text-slate-400">/mo</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold bg-primary-light text-primary px-2.5 py-1 rounded-full">
                                    {propertyTypeLabel[detail.propertyType] || detail.propertyType}
                                </span>
                                <span className="text-xs text-slate-400">{daysAgo(detail.createdAt)}</span>
                            </div>
                        </div>

                        {/* Key Specs */}
                        <div className="px-5 pt-3 grid grid-cols-5 gap-2">
                            {detail.bedrooms && (
                                <div className="bg-slate-50 rounded-xl py-2 text-center border border-slate-100">
                                    <div className="text-base font-bold text-slate-900">{detail.bedrooms}</div>
                                    <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wide">Beds</div>
                                </div>
                            )}
                            {detail.bathrooms && (
                                <div className="bg-slate-50 rounded-xl py-2 text-center border border-slate-100">
                                    <div className="text-base font-bold text-slate-900">{detail.bathrooms}</div>
                                    <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wide">Baths</div>
                                </div>
                            )}
                            {detail.area && (
                                <div className="bg-slate-50 rounded-xl py-2 text-center border border-slate-100">
                                    <div className="text-base font-bold text-slate-900">{detail.area}</div>
                                    <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wide">Sq ft</div>
                                </div>
                            )}
                            {detail.floor != null && detail.totalFloors && (
                                <div className="bg-slate-50 rounded-xl py-2 text-center border border-slate-100">
                                    <div className="text-base font-bold text-slate-900">{detail.floor === 0 ? "G" : detail.floor}/{detail.totalFloors}</div>
                                    <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wide">Floor</div>
                                </div>
                            )}
                            {detail.furnishing && (
                                <div className="bg-slate-50 rounded-xl py-2 text-center border border-slate-100">
                                    <div className="text-base font-bold text-slate-900">{detail.furnishing === "SEMI_FURNISHED" ? "Semi" : detail.furnishing === "FURNISHED" ? "Yes" : "No"}</div>
                                    <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wide">Furnished</div>
                                </div>
                            )}
                        </div>

                        <Divider />

                        {/* Pricing Breakdown */}
                        <div className="px-5">
                            <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide mb-3">Pricing Breakdown</h3>
                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Rent</span>
                                    <span className="text-slate-900 font-medium">₹{detail.rent.toLocaleString("en-IN")}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Security Deposit</span>
                                    <span className="text-slate-900 font-medium">{detail.deposit ? `₹${detail.deposit.toLocaleString("en-IN")}` : "—"}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Maintenance</span>
                                    <span className="text-slate-900 font-medium">{detail.maintenance ? `₹${detail.maintenance.toLocaleString("en-IN")}/mo` : "—"}</span>
                                </div>
                                <div className="border-t border-dashed border-slate-200 pt-2 mt-2" />
                                <div className="flex justify-between font-semibold">
                                    <span className="text-slate-700">Total Monthly</span>
                                    <span className="text-slate-900">₹{totalMonthly.toLocaleString("en-IN")}</span>
                                </div>
                            </div>
                        </div>

                        {/* Available From */}
                        {detail.availableFrom && (
                            <div className="px-5 mt-3 flex items-center gap-2 text-sm">
                                <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                                </svg>
                                <span className="text-slate-500">Available from</span>
                                <span className="text-slate-900 font-medium">
                                    {new Date(detail.availableFrom).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                </span>
                            </div>
                        )}

                        {/* <Divider /> */}

                        {/* Rent Analysis — commented out until we have real comparables data */}
                        {/*
                        <div className="px-5">
                            <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide mb-3">Rent Analysis</h3>
                            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs text-slate-500">Area average for {detail.bedrooms || 1}BHK</span>
                                    <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Fair Price</span>
                                </div>
                                <div className="relative h-2 bg-slate-200 rounded-full overflow-hidden">
                                    <div className="absolute inset-y-0 left-[15%] right-[15%] bg-gradient-to-r from-emerald-300 via-emerald-400 to-amber-300 rounded-full" />
                                    <div className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white border-2 border-primary rounded-full shadow-sm" style={{ left: "45%" }} />
                                </div>
                                <div className="flex justify-between mt-2 text-xs text-slate-400">
                                    <span>₹{Math.round(detail.rent * 0.6).toLocaleString("en-IN")}</span>
                                    <span>₹{Math.round(detail.rent * 1.5).toLocaleString("en-IN")}</span>
                                </div>
                            </div>
                        </div>

                        <Divider />
                        */}

                        {/* Nearby Transit */}
                        <div className="px-5">
                            <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide mb-3">Nearby Transit</h3>
                            <div className="space-y-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center shrink-0 border border-violet-100">
                                        <svg className="w-4 h-4 text-violet-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h8m-8 4h8m-4 4v4m-4-4h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v8a2 2 0 002 2zm-4 4h12" />
                                        </svg>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-sm text-slate-900 font-medium">Nearest Metro Station</div>
                                        <div className="text-xs text-slate-400">Coming soon</div>
                                    </div>
                                    <span className="text-xs text-slate-300 shrink-0">-- min</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-sky-50 flex items-center justify-center shrink-0 border border-sky-100">
                                        <svg className="w-4 h-4 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h8m-8 4h4m4 6H8a2 2 0 01-2-2V5a2 2 0 012-2h8a2 2 0 012 2v10a2 2 0 01-2 2zm-8 2h16" />
                                        </svg>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-sm text-slate-900 font-medium">Nearest Bus Stop</div>
                                        <div className="text-xs text-slate-400">Coming soon</div>
                                    </div>
                                    <span className="text-xs text-slate-300 shrink-0">-- min</span>
                                </div>
                            </div>
                        </div>

                        <Divider />

                        {/* Locality Scores */}
                        <div className="px-5">
                            <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide mb-3">Locality Scores</h3>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { label: "Safety", score: null },
                                    { label: "Connectivity", score: null },
                                    { label: "Lifestyle", score: null },
                                ].map(s => (
                                    <div key={s.label} className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
                                        <div className="text-xl font-bold text-slate-200">--</div>
                                        <div className="text-[11px] text-slate-400 mt-1 font-medium">{s.label}</div>
                                    </div>
                                ))}
                            </div>
                            <p className="text-xs text-slate-300 mt-2 text-center">Locality intelligence coming soon</p>
                        </div>

                        <Divider />

                        {/* Description */}
                        {detail.description && (
                            <>
                                <div className="px-5">
                                    <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide mb-2">About</h3>
                                    <p className="text-sm text-slate-600 leading-relaxed">{detail.description}</p>
                                </div>
                                <Divider />
                            </>
                        )}

                        {/* Amenities */}
                        {detail.amenities?.length > 0 && (
                            <>
                                <div className="px-5">
                                    <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide mb-3">Amenities</h3>
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                                        {detail.amenities.map(a => (
                                            <div key={a} className="flex items-center gap-2 text-sm text-slate-600">
                                                <svg className="w-4 h-4 text-primary shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                                                </svg>
                                                {a}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <Divider />
                            </>
                        )}

                        {/* Footer info */}
                        <div className="px-5 pb-4 flex items-center justify-between">
                            <button className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer transition-colors flex items-center gap-1.5">
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9" />
                                </svg>
                                Report listing
                            </button>
                            <span className="text-xs text-slate-300 font-mono">ID: {detail.id.slice(0, 8)}</span>
                        </div>
                    </div>

                    {/* Sticky Contact Footer */}
                    <div className="shrink-0 border-t border-slate-100 px-5 py-3 bg-white/95 backdrop-blur-sm rounded-b-2xl">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-full bg-slate-900 flex items-center justify-center text-xs font-bold text-white shrink-0">
                                    {detail.ownerName.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                    <div className="text-sm font-medium text-slate-900 leading-tight truncate">{detail.ownerName}</div>
                                    <div className="text-xs text-slate-400">{ownerTypeLabel[detail.ownerType] || detail.ownerType}</div>
                                </div>
                            </div>
                            {detail.ownerPhone && (
                                <div className="flex items-center gap-2 shrink-0">
                                    <a
                                        href={`https://wa.me/91${detail.ownerPhone.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(`Hi, I'm interested in your property "${detail.title}" listed on rents.app`)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="bg-[#25D366] hover:bg-[#1fb855] text-white text-sm font-medium px-3 py-2 rounded-xl transition-colors flex items-center gap-1.5 shadow-sm"
                                    >
                                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                                        </svg>
                                        WhatsApp
                                    </a>
                                    <a
                                        href={`tel:${detail.ownerPhone}`}
                                        className="bg-primary hover:bg-primary-dark text-white text-sm font-medium px-3 py-2 rounded-xl transition-colors flex items-center gap-1.5 shadow-sm shadow-primary/20"
                                    >
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                        </svg>
                                        Call
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            ) : isOpen ? (
                <div className="flex flex-col items-center justify-center flex-1 text-slate-400">
                    <svg className="w-12 h-12 text-slate-200 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-sm">Listing not found</p>
                </div>
            ) : null}

            {/* Lightbox */}
            {lightbox && images.length > 0 && createPortal(
                <div className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center" onClick={() => setLightbox(false)}>
                    <img
                        src={images[imageIndex]}
                        alt=""
                        className="max-w-[90vw] max-h-[85vh] object-contain rounded-xl"
                        onClick={e => e.stopPropagation()}
                    />

                    {images.length > 1 && (
                        <>
                            <button
                                onClick={e => { e.stopPropagation(); setImageIndex(i => (i - 1 + images.length) % images.length); }}
                                className="absolute left-6 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white rounded-full w-12 h-12 flex items-center justify-center cursor-pointer transition-colors"
                            >
                                <ChevronLeft className="w-6 h-6" />
                            </button>
                            <button
                                onClick={e => { e.stopPropagation(); setImageIndex(i => (i + 1) % images.length); }}
                                className="absolute right-6 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white rounded-full w-12 h-12 flex items-center justify-center cursor-pointer transition-colors"
                            >
                                <ChevronRight className="w-6 h-6" />
                            </button>
                        </>
                    )}

                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/50 text-sm font-medium">
                        {imageIndex + 1} / {images.length}
                    </div>

                    <button
                        onClick={() => setLightbox(false)}
                        className="absolute top-5 right-5 text-white/60 hover:text-white w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
                    >
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>,
                document.body
            )}
        </div>
    );
}
