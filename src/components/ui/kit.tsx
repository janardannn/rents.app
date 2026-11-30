/**
 * rents.app UI kit — "City Paper". Use these instead of ad-hoc styles so every section
 * reads as the same printed guide. Tokens live in globals.css (@theme + night theme):
 * bg-paper / bg-paper-2 / bg-card · text-ink / ink-2 / ink-3 · border-rule / rule-strong
 * tomato (brand, selection) · forest/mustard/tomato (verdicts) · cobalt/plum/teal/rust (anchors)
 * font-display (Fraunces) · font-sans (Schibsted Grotesk) · font-mono (IBM Plex Mono)
 * .kicker (small caps label) · .lift / .lift-sm (hard offset shadow) · .press (pressable)
 */
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { Icon, type IconName } from "./icon";

type Tone = "ink" | "tomato" | "ghost" | "plain";

const BTN: Record<Tone, string> = {
  ink: "bg-ink text-paper border-[1.5px] border-ink lift-sm press hover:bg-ink-2",
  tomato: "bg-tomato text-white border-[1.5px] border-ink lift-sm press hover:bg-tomato-deep",
  ghost: "bg-card text-ink border-[1.5px] border-ink lift-sm press hover:bg-paper-2",
  plain: "text-ink-2 hover:text-ink border border-transparent hover:border-rule",
};

export function Button({
  tone = "ghost",
  size = "md",
  icon,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; size?: "sm" | "md" | "lg"; icon?: IconName }) {
  const pad = size === "sm" ? "px-2.5 py-1 text-xs" : size === "lg" ? "px-5 py-3 text-[15px]" : "px-3.5 py-2 text-sm";
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-[3px] font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none ${pad} ${BTN[tone]} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === "sm" ? 13 : 16} strokeWidth={2} />}
      {children}
    </button>
  );
}

/** Toggle chip: ruled box, inked when on. */
export function Chip({ on, onClick, children, className = "" }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`shrink-0 rounded-[3px] border px-2.5 py-1 text-xs font-semibold transition-colors ${on ? "border-ink bg-ink text-paper" : "border-rule bg-card text-ink-2 hover:border-ink hover:text-ink"} ${className}`}
    >
      {children}
    </button>
  );
}

/** Inked label, like a rubber stamp. */
export function Stamp({ children, color, className = "" }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border-[1.5px] px-1.5 py-[1px] font-mono text-[10.5px] font-semibold uppercase tracking-wide ${className}`}
      style={color ? { color, borderColor: color } : undefined}
    >
      {children}
    </span>
  );
}

export function Kicker({ children, className = "", color }: { children: ReactNode; className?: string; color?: string }) {
  return (
    <p className={`kicker ${color ? "" : "text-tomato"} ${className}`} style={color ? { color } : undefined}>
      {children}
    </p>
  );
}

/** Section heading: kicker + serif headline + optional deck. */
export function SectionHead({ kicker, title, deck, aside }: { kicker: string; title: ReactNode; deck?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="border-b border-rule-strong pb-3">
      <div className="flex items-start justify-between gap-3">
        <Kicker>{kicker}</Kicker>
        {aside}
      </div>
      <h2 className="mt-1 font-display text-[28px] font-semibold leading-[1.05] tracking-[-0.015em]">{title}</h2>
      {deck && <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">{deck}</p>}
    </header>
  );
}

export function Rule({ className = "" }: { className?: string }) {
  return <hr className={`border-0 border-t border-rule ${className}`} />;
}

/** Big figure with a small label, ledger style. */
export function Figure({ value, label, color }: { value: ReactNode; label: string; color?: string }) {
  return (
    <div>
      <div className="font-mono text-xl font-semibold tabular leading-none" style={color ? { color } : undefined}>{value}</div>
      <div className="kicker mt-1 text-ink-3">{label}</div>
    </div>
  );
}

export const fieldClass =
  "w-full rounded-[3px] border-[1.5px] border-rule bg-card px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-ink";

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="kicker mb-1.5 block text-ink-3">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[11px] text-ink-3">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-tomato">{error}</span>}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldClass} ${props.className ?? ""}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldClass} min-h-20 resize-y ${props.className ?? ""}`} />;
}

export function Empty({ icon = "search", title, body }: { icon?: IconName; title: string; body?: string }) {
  return (
    <div className="border border-dashed border-rule px-6 py-8 text-center">
      <Icon name={icon} size={22} className="mx-auto text-ink-3" />
      <p className="mt-2 font-display text-lg font-semibold">{title}</p>
      {body && <p className="mt-1 text-xs text-ink-3">{body}</p>}
    </div>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <span
      className="inline-block animate-spin rounded-full border-2 border-rule border-t-ink"
      style={{ width: size, height: size }}
      aria-label="Loading"
    />
  );
}

/** Five pips, filled to the rating. */
export function Pips({ value, max = 5, color }: { value: number; max?: number; color?: string }) {
  return (
    <span className="inline-flex gap-[3px]" aria-label={`${value} of ${max}`}>
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} className="h-2 w-2 border border-ink" style={{ background: i < value ? color ?? "var(--color-ink)" : "transparent" }} />
      ))}
    </span>
  );
}

/** Stable anonymous id for votes and anonymous contributions (per browser). */
export function clientKey(): string {
  try {
    let k = localStorage.getItem("rents-client-key");
    if (!k) {
      k = crypto.randomUUID();
      localStorage.setItem("rents-client-key", k);
    }
    return k;
  } catch {
    return "anon";
  }
}

export function timeAgo(date: string | Date): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const d = Math.floor(s / 86400);
  if (d < 30) return `${d}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}
