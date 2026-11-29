import Link from "next/link";

/** Crisp vector take on the coral house-on-a-map logo. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="rents-mark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff8a7a" />
          <stop offset="1" stopColor="#f2454b" />
        </linearGradient>
      </defs>
      <path
        d="M16 3.2c.5 0 1 .18 1.4.52l9.1 7.7c.6.5.5 1.48-.3 1.48H24v7.4c0 1.2-.97 2.2-2.2 2.2h-3.3v-5.3a2.5 2.5 0 0 0-5 0v5.3h-3.3A2.2 2.2 0 0 1 8 20.3v-7.4H5.8c-.8 0-.9-.98-.3-1.48l9.1-7.7c.4-.34.9-.52 1.4-.52Z"
        fill="url(#rents-mark)"
      />
      <path d="M4 25.6 10 24l6 2.2 6-2.2 6 1.6v3.2l-6-1.6-6 2.2-6-2.2-6 1.6Z" fill="#f75c5f" opacity="0.75" />
    </svg>
  );
}

export default function Logo({ size = 28, withWord = true, href = "/" }: { size?: number; withWord?: boolean; href?: string | null }) {
  const inner = (
    <span className="inline-flex items-center gap-2 select-none">
      <LogoMark size={size} />
      {withWord && (
        <span className="font-brand text-coral leading-none tracking-tight" style={{ fontSize: size * 0.78 }}>
          rents.app
        </span>
      )}
    </span>
  );
  return href ? (
    <Link href={href} aria-label="rents.app home" className="inline-flex hover:opacity-90 transition-opacity">
      {inner}
    </Link>
  ) : (
    inner
  );
}
