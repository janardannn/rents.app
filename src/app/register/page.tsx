"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell, authInput, safeCallback } from "@/components/auth-shell";
import { Icon } from "@/components/ui/icon";

type Intent = "rent" | "INDIVIDUAL" | "BROKER";

function RegisterForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const callbackUrl = safeCallback(sp.get("callbackUrl"));
  const [intent, setIntent] = useState<Intent>(sp.get("host") ? "INDIVIDUAL" : "rent");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "");
    const password = String(fd.get("password") ?? "");
    const body = {
      name: String(fd.get("name") ?? ""),
      email,
      password,
      phone: String(fd.get("phone") ?? ""),
      role: intent === "rent" ? "USER" : "OWNER",
      ownerType: intent === "rent" ? undefined : intent,
    };
    try {
      const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) {
        // Field errors come back as { field: [messages] }; conflicts as a string.
        setErrors(
          typeof data.error === "string"
            ? { form: data.error }
            : Object.fromEntries(Object.entries((data.error ?? {}) as Record<string, string[]>).map(([k, v]) => [k, v[0]])),
        );
        setLoading(false);
        return;
      }
      const login = await signIn("credentials", { email, password, redirect: false });
      router.push(login?.error ? "/login" : callbackUrl);
      router.refresh();
    } catch {
      setErrors({ form: "Something went wrong. Please try again." });
      setLoading(false);
    }
  };

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-fg-2">{label}</span>
      <input name={name} required className={authInput} {...props} />
      {errors[name] && <span className="mt-1 block text-xs text-high">{errors[name]}</span>}
    </label>
  );

  return (
    <AuthShell title="Create your account" subtitle="Takes thirty seconds. Your number is only shown to signed-in renters.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && <p className="rounded-xl border border-high/30 bg-high/10 px-3.5 py-2.5 text-sm text-high">{errors.form}</p>}

        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white/[0.04] p-1.5">
          {([
            ["rent", "Find a home", "search"],
            ["INDIVIDUAL", "I'm an owner", "home"],
            ["BROKER", "I'm a broker", "briefcase"],
          ] as const).map(([v, label, icon]) => (
            <button
              key={v}
              type="button"
              onClick={() => setIntent(v)}
              aria-pressed={intent === v}
              className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-medium transition ${intent === v ? "bg-coral text-white" : "text-fg-2 hover:text-fg"}`}
            >
              <Icon name={icon} size={17} />
              {label}
            </button>
          ))}
        </div>

        {field("name", "Full name", { autoComplete: "name", placeholder: "Your name" })}
        {field("email", "Email", { type: "email", autoComplete: "email", placeholder: "you@example.com" })}
        {field("phone", "Mobile number", { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "98765 43210" })}
        {field("password", "Password", { type: "password", autoComplete: "new-password", minLength: 8, placeholder: "At least 8 characters" })}
        {errors.ownerType && <p className="text-xs text-high">{errors.ownerType}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-coral py-3 text-sm font-semibold text-white transition hover:bg-coral-deep disabled:opacity-60"
        >
          {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          Create account
        </button>
      </form>
      <p className="mt-6 text-sm text-fg-3">
        Already have one?{" "}
        <Link href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="font-medium text-fg hover:text-coral">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
