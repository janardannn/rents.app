"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell, safeCallback } from "@/components/auth-shell";
import { Button, Field, Spinner, TextInput } from "@/components/ui/kit";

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
        {error && <p className="rounded-[3px] border-[1.5px] border-tomato bg-card px-3 py-2 text-sm font-medium text-tomato">{error}</p>}
        <Field label="Email">
          <TextInput name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
        </Field>
        <Field label="Password">
          <TextInput name="password" type="password" required autoComplete="current-password" />
        </Field>
        <Button type="submit" tone="ink" size="lg" disabled={loading} className="mt-2 w-full">
          {loading && <Spinner size={14} />}
          Sign in
        </Button>
      </form>
      <p className="mt-6 border-t border-rule pt-4 text-sm text-ink-3">
        New here?{" "}
        <Link href={`/register?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="font-semibold text-ink ink-link hover:text-tomato">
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
