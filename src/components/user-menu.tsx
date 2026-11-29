"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { Icon } from "@/components/ui/icon";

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

  if (status === "loading") return <div className="glass h-11 w-11 animate-pulse rounded-full" />;

  if (!session) {
    const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(here)}`}
        className="glass flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium text-fg transition hover:border-line-strong"
      >
        <Icon name="user" size={16} />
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
        className={`grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-coral to-[#ff9a7a] font-display text-base font-bold text-white shadow-lg transition ${open ? "ring-2 ring-white/70" : ""}`}
      >
        {initial}
      </button>
      {open && (
        <div className="glass absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl animate-fade">
          <div className="border-b border-line px-4 py-3.5">
            <p className="truncate text-sm font-semibold text-fg">{session.user?.name}</p>
            <p className="mt-0.5 truncate text-xs text-fg-3">{session.user?.email}</p>
            <span className="mt-2 inline-block rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-fg-2">
              {role === "OWNER" ? (session.user.ownerType === "BROKER" ? "Broker" : "Owner") : role === "ADMIN" ? "Admin" : "Renter"}
            </span>
          </div>
          <button
            type="button"
            onClick={async () => {
              // Stay on this origin: the dev server binds 0.0.0.0, which NextAuth would redirect to.
              await signOut({ redirect: false });
              window.location.assign("/");
            }}
            className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm text-fg-2 transition hover:bg-white/5 hover:text-fg"
          >
            <Icon name="logout" size={16} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
