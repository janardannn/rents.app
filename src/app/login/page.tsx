"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell, authInput, safeCallback } from "@/components/auth-shell";

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const callbackUrl = safeCallback(sp.get("callbackUrl"));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const res = await signIn("credentials", {
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? ""),
      redirect: false,
    });
    if (res?.error) {
      setLoading(false);
      setError("That email and password don't match.");
      return;
    }
    router.push(callbackUrl);
    router.refresh();
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to see owner numbers and list your own place.">
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-xl border border-high/30 bg-high/10 px-3.5 py-2.5 text-sm text-high">{error}</p>}
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-fg-2">Email</span>
          <input name="email" type="email" required autoComplete="email" className={authInput} placeholder="you@example.com" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-fg-2">Password</span>
          <input name="password" type="password" required autoComplete="current-password" className={authInput} />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-coral py-3 text-sm font-semibold text-white transition hover:bg-coral-deep disabled:opacity-60"
        >
          {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          Sign in
        </button>
      </form>
      <p className="mt-6 text-sm text-fg-3">
        New here?{" "}
        <Link href={`/register?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="font-medium text-fg hover:text-coral">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
