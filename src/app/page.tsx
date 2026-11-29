"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { LogoMark } from "@/components/logo";

function Splash() {
  return (
    <div className="fixed inset-0 grid place-items-center bg-ink">
      <div className="animate-pulse">
        <LogoMark size={44} />
      </div>
    </div>
  );
}

// Mapbox and the URL/localStorage-driven state are browser-only.
const Atlas = dynamic(() => import("@/components/atlas/atlas"), { ssr: false, loading: Splash });

export default function HomePage() {
  return (
    <Suspense fallback={<Splash />}>
      <Atlas />
    </Suspense>
  );
}
