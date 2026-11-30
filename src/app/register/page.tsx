"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell, safeCallback } from "@/components/auth-shell";
import { Button, Field, Spinner, TextInput } from "@/components/ui/kit";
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
    <Field label={label} error={errors[name]}>
      <TextInput name={name} required {...props} />
    </Field>
  );

  return (
    <AuthShell title="Create your account" subtitle="Takes thirty seconds. Your number is only shown to signed-in renters.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && <p className="rounded-[3px] border-[1.5px] border-tomato bg-card px-3 py-2 text-sm font-medium text-tomato">{errors.form}</p>}

        <div className="grid grid-cols-3 gap-1.5">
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
              className={`flex flex-col items-center gap-1.5 rounded-[3px] border-[1.5px] px-2 py-2.5 text-xs font-semibold transition-colors ${intent === v ? "border-ink bg-ink text-paper lift-sm" : "border-rule bg-card text-ink-2 hover:border-ink hover:text-ink"}`}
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
        {errors.ownerType && <p className="text-xs font-medium text-tomato">{errors.ownerType}</p>}

        <Button type="submit" tone="ink" size="lg" disabled={loading} className="mt-2 w-full">
          {loading && <Spinner size={14} />}
          Create account
        </Button>
      </form>
      <p className="mt-6 border-t border-rule pt-4 text-sm text-ink-3">
        Already have one?{" "}
        <Link href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="font-semibold text-ink ink-link hover:text-tomato">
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
