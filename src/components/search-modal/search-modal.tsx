"use client";

import { useState } from "react";
import { Dialog } from "@headlessui/react";
import { useForm, Controller } from "react-hook-form";
import * as Slider from "@radix-ui/react-slider";

import { SearchModalType } from "@/types/search-modal-type";

import dynamic from "next/dynamic";
const SearchBox = dynamic(
    () => import("@mapbox/search-js-react").then(mod => mod.SearchBox),
    {
        ssr: false,
    }
)

interface SearchModalProps {
    onApplyFilters?: (data: SearchModalType) => void;
}

const SearchModal = ({ onApplyFilters }: SearchModalProps) => {
    const [isOpen, setIsOpen] = useState(false);

    const [displayText, setDisplayText] = useState("Search by location, property type, budget...");
    const [applied, setApplied] = useState(false);

    const { register, handleSubmit, control, watch, reset, setValue } = useForm<SearchModalType>({
        defaultValues: {
            location: "",
            placeDetails: null,
            propertyType: {
                pg: true,
                flat: true,
                shared: true,
            },
            ownerType: {
                owner: true,
                broker: true,
            },
            budget: [5000, 50000],
        },
    });

    const budgetValues = watch("budget");

    const onSubmit = (data: SearchModalType) => {
        setApplied(true);
        const types = (Object.keys(data.propertyType) as Array<keyof typeof data.propertyType>)
            .filter((key) => data.propertyType[key])
            .join(", ");
        const owners = (Object.keys(data.ownerType) as Array<keyof typeof data.ownerType>)
            .filter((key) => data.ownerType[key])
            .join(", ");
        setDisplayText(
            `${types} in ${data.location}${owners ? ` · ${owners}` : ""} · ₹${data.budget[0].toLocaleString("en-IN")} - ₹${data.budget[1].toLocaleString("en-IN")}`
        );
        setIsOpen(false);
        onApplyFilters?.(data);
    };

    const handleClear = () => {
        reset();
    };

    const handleClick = () => {
        setIsOpen(!isOpen);
    };

    return (
        <>
            <Dialog
                open={isOpen}
                onClose={() => setIsOpen(false)}
                className="relative z-50"
            >
                <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
                    aria-hidden="true"
                />
                <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
                    <Dialog.Panel className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
                        <form onSubmit={handleSubmit(onSubmit)}>
                            <div className="flex items-center justify-between mb-6">
                                <Dialog.Title className="text-xl font-semibold text-slate-900">
                                    Find your place
                                </Dialog.Title>
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-lg hover:bg-slate-50"
                                >
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>

                            <div className="space-y-6">
                                {/* Location */}
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">Location</label>
                                    <SearchBox
                                        accessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN as string}
                                        onRetrieve={(result) => {
                                            const selectedFeature = result.features[0];
                                            setValue("location", selectedFeature.properties.full_address);
                                            setValue("placeDetails", {
                                                name: selectedFeature.properties.name,
                                                address: selectedFeature.properties.full_address,
                                                coords: {
                                                    lng: selectedFeature.geometry.coordinates[0],
                                                    lat: selectedFeature.geometry.coordinates[1],
                                                }
                                            });
                                        }}
                                        options={{
                                            language: "en",
                                            country: "IN",
                                        }}
                                    />
                                </div>

                                {/* Property Type */}
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">Property Type</label>
                                    <div className="flex flex-wrap gap-2">
                                        {[
                                            { key: "propertyType.pg" as const, label: "PG" },
                                            { key: "propertyType.flat" as const, label: "Flat" },
                                            { key: "propertyType.shared" as const, label: "Shared Room" },
                                        ].map((item) => (
                                            <label
                                                key={item.key}
                                                className="relative flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 cursor-pointer hover:border-slate-300 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary-light"
                                            >
                                                <input
                                                    type="checkbox"
                                                    {...register(item.key)}
                                                    className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                                                />
                                                <span className="text-sm text-slate-700">{item.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                {/* Owner Type */}
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">Posted By</label>
                                    <div className="flex flex-wrap gap-2">
                                        {[
                                            { key: "ownerType.owner" as const, label: "Owner" },
                                            { key: "ownerType.broker" as const, label: "Broker" },
                                        ].map((item) => (
                                            <label
                                                key={item.key}
                                                className="relative flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 cursor-pointer hover:border-slate-300 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary-light"
                                            >
                                                <input
                                                    type="checkbox"
                                                    {...register(item.key)}
                                                    className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                                                />
                                                <span className="text-sm text-slate-700">{item.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                {/* Budget */}
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-sm font-medium text-slate-700">Budget Range</label>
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
                                    <div className="flex justify-between mt-1 text-xs text-slate-400">
                                        <span>₹1,000</span>
                                        <span>₹1,00,000</span>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-8 flex gap-3">
                                <button
                                    type="button"
                                    onClick={handleClear}
                                    className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-600 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors border border-slate-200"
                                >
                                    Reset
                                </button>
                                <button
                                    type="submit"
                                    className="flex-[2] px-4 py-2.5 text-sm font-medium text-white bg-primary rounded-xl hover:bg-primary-dark transition-colors shadow-sm shadow-primary/20"
                                >
                                    Search Properties
                                </button>
                            </div>
                        </form>
                    </Dialog.Panel>
                </div>
            </Dialog>

            {/* Trigger Button */}
            <div
                onClick={handleClick}
                className={`mt-4 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl p-4 max-w-xl w-full pointer-events-auto cursor-pointer border border-white/50 transition-all hover:shadow-2xl hover:scale-[1.01] active:scale-[0.99] ${applied ? "text-slate-800" : "text-slate-400"}`}
            >
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary-light flex items-center justify-center shrink-0">
                        <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className={`text-base font-medium truncate ${applied ? "text-slate-900" : "text-slate-400"}`}>
                            {displayText}
                        </p>
                    </div>
                    <svg className="w-5 h-5 text-slate-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                </div>
            </div>
        </>
    );
};

export default SearchModal;
