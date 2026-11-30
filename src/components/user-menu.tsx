"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { Icon } from "@/components/ui/icon";
import { Stamp } from "@/components/ui/kit";

export default function UserMenu() {
  const { data: session, status } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (status === "loading") return <div className="h-9 w-9 animate-pulse rounded-[3px] border-[1.5px] border-rule bg-paper-2" />;

  if (!session) {
    const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(here)}`}
        className="press lift-sm inline-flex items-center justify-center gap-1.5 rounded-[3px] border-[1.5px] border-ink bg-card px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:bg-paper-2"
      >
        <Icon name="user" size={13} strokeWidth={2} />
        Sign in
      </Link>
    );
  }

  const initial = (session.user?.name?.[0] || session.user?.email?.[0] || "U").toUpperCase();
  const role = session.user?.role;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-label="Account"
        aria-expanded={open}
        className={`press grid h-9 w-9 place-items-center rounded-[3px] border-[1.5px] border-ink bg-tomato font-display text-base font-semibold text-white ${open ? "lift-sm" : ""}`}
      >
        {initial}
      </button>
      {open && (
        <div className="lift absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-[3px] border-[1.5px] border-ink bg-card animate-fade">
          <div className="border-b border-rule px-4 py-3.5">
            <p className="truncate font-display text-base font-semibold text-ink">{session.user?.name}</p>
            <p className="mt-0.5 truncate text-xs text-ink-3">{session.user?.email}</p>
            <div className="mt-2">
              <Stamp className="text-ink-2">
                {role === "OWNER" ? (session.user.ownerType === "BROKER" ? "Broker" : "Owner") : role === "ADMIN" ? "Admin" : "Renter"}
              </Stamp>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              // Stay on this origin: the dev server binds 0.0.0.0, which NextAuth would redirect to.
              await signOut({ redirect: false });
              window.location.assign("/");
            }}
            className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-medium text-ink-2 transition-colors hover:bg-paper-2 hover:text-ink"
          >
            <Icon name="logout" size={16} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
