"use client";

import { useSession, signOut } from "next-auth/react";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";

interface UserMenuProps {
    variant?: "floating" | "inline";
}

export default function UserMenu({ variant = "floating" }: UserMenuProps) {
    const { data: session, status } = useSession();
    const [open, setOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    if (status === "loading") {
        return (
            <div className={variant === "floating" ? "fixed top-5 right-5 z-50" : ""}>
                <div className="w-10 h-10 rounded-full bg-white/80 backdrop-blur-sm animate-pulse border border-slate-200/50" />
            </div>
        );
    }

    if (!session) {
        return (
            <div className={variant === "floating" ? "fixed top-5 right-5 z-50" : ""}>
                <Link
                    href="/login"
                    className="bg-white/90 backdrop-blur-md hover:bg-white text-slate-800 text-sm font-medium px-5 py-2.5 rounded-full shadow-lg transition-all hover:shadow-xl flex items-center gap-2 border border-slate-100"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                    </svg>
                    Sign In
                </Link>
            </div>
        );
    }

    const initial = (session.user?.name?.[0] || session.user?.email?.[0] || "U").toUpperCase();

    return (
        <div className={variant === "floating" ? "fixed top-5 right-5 z-50" : "relative"} ref={menuRef}>
            <button
                onClick={() => setOpen(o => !o)}
                className={`w-10 h-10 rounded-full bg-slate-900 hover:bg-slate-800 flex items-center justify-center text-sm font-bold text-white cursor-pointer transition-all hover:shadow-lg ${variant === "floating" ? "shadow-lg" : ""} ${open ? "ring-2 ring-primary ring-offset-2" : ""}`}
            >
                {initial}
            </button>

            {open && (
                <div className={`absolute mt-2 w-60 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-50 overflow-hidden ${variant === "inline" ? "left-0" : "right-0"}`}>
                    <div className="px-4 py-3 border-b border-slate-50">
                        <p className="text-sm font-semibold text-slate-900 truncate">{session.user?.name}</p>
                        <p className="text-xs text-slate-400 truncate mt-0.5">{session.user?.email}</p>
                    </div>
                    <button
                        onClick={() => signOut({ callbackUrl: "/" })}
                        className="w-full text-left px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer transition-colors flex items-center gap-2.5"
                    >
                        <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                        </svg>
                        Sign Out
                    </button>
                </div>
            )}
        </div>
    );
}
