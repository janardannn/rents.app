import Link from "next/link";

/** House-on-a-map mark, drawn in ink with a tomato roof so it prints in one or two colours. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M4 13.2 16 3.5l12 9.7" fill="none" stroke="var(--color-tomato)" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" />
      <path d="M8 12.5V22h16v-9.5" fill="none" stroke="var(--color-ink)" strokeWidth="2.6" />
      <path d="M13.5 22v-5.5h5V22" fill="none" stroke="var(--color-ink)" strokeWidth="2.2" />
      <path d="M2.5 26.5 9 25l7 2 7-2 6.5 1.5" fill="none" stroke="var(--color-ink)" strokeWidth="1.6" strokeDasharray="2.2 1.6" />
    </svg>
  );
}

export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <span className="font-display font-semibold leading-none tracking-[-0.02em] text-ink" style={{ fontSize: size }}>
      rents<span className="text-tomato">.</span>app
    </span>
  );
}

export default function Logo({ size = 26, withWord = true, href = "/" }: { size?: number; withWord?: boolean; href?: string | null }) {
  const inner = (
    <span className="inline-flex select-none items-center gap-2">
      <LogoMark size={size} />
      {withWord && <Wordmark size={size * 0.85} />}
    </span>
  );
  return href ? (
    <Link href={href} aria-label="rents.app home" className="inline-flex transition-opacity hover:opacity-80">
      {inner}
    </Link>
  ) : (
    inner
  );
}
