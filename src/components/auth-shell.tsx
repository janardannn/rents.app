import Logo from "@/components/logo";
import { Kicker } from "@/components/ui/kit";

/** Only same-site paths are allowed as post-auth destinations (no open redirects). */
export function safeCallback(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  return raw;
}

function editionDate(): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());
}

const ZONES = [
  { id: "a", cx: 215, cy: 250, color: "var(--color-cobalt)", r: [64, 118, 172], n: "1" },
  { id: "b", cx: 400, cy: 330, color: "var(--color-plum)", r: [48, 90, 132], n: "2" },
  { id: "c", cx: 285, cy: 420, color: "var(--color-teal)", r: [38, 74], n: "3" },
];

/** Front-page illustration: hatched travel-time zones, numbered places and price stamps, no map tiles. */
function FrontPage() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        {ZONES.map(z => (
          <pattern key={z.id} id={`hatch-${z.id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="7" stroke={z.color} strokeWidth="1.2" />
          </pattern>
        ))}
      </defs>
      {/* street grid */}
      {Array.from({ length: 14 }).map((_, i) => (
        <path key={`h${i}`} d={`M0 ${i * 48 + 10} L600 ${i * 48 + 34}`} stroke="var(--color-rule)" strokeWidth="1" fill="none" />
      ))}
      {Array.from({ length: 13 }).map((_, i) => (
        <path key={`v${i}`} d={`M${i * 50 + 20} 0 L${i * 50 - 20} 640`} stroke="var(--color-rule)" strokeWidth="1" fill="none" />
      ))}
      {/* ring road and river-ish line */}
      <path d="M-10 520 C150 470 260 560 420 500 S600 470 620 480" fill="none" stroke="var(--color-ink)" strokeWidth="2.5" />
      <path d="M-10 528 C150 478 260 568 420 508 S600 478 620 488" fill="none" stroke="var(--color-ink)" strokeWidth="0.8" />
      {/* travel-time zones, outermost first */}
      {ZONES.map(z =>
        [...z.r].reverse().map((r, i, a) => (
          <ellipse
            key={`${z.id}${r}`}
            cx={z.cx}
            cy={z.cy}
            rx={r * 1.12}
            ry={r * 0.92}
            fill={i === a.length - 1 ? `url(#hatch-${z.id})` : "none"}
            fillOpacity={0.55}
            stroke={z.color}
            strokeWidth={i === 0 ? 1.8 : 1.1}
            strokeDasharray={i === 0 ? undefined : "5 4"}
          />
        )),
      )}
      {/* labels on rings */}
      {[["15 min", 215, 250 - 64 * 0.92 - 4], ["30 min", 400, 330 - 90 * 0.92 - 4], ["45 min", 215, 250 - 172 * 0.92 - 4]].map(([t, x, y]) => (
        <text key={String(t) + x} x={Number(x)} y={Number(y)} textAnchor="middle" fontSize="10" fontWeight="600" letterSpacing="1" fill="var(--color-ink-2)" fontFamily="var(--font-plex-mono), monospace">
          {String(t).toUpperCase()}
        </text>
      ))}
      {/* the user's places */}
      {ZONES.map(z => (
        <g key={`p${z.id}`}>
          <circle cx={z.cx} cy={z.cy} r="12" fill={z.color} stroke="var(--color-ink)" strokeWidth="2" />
          <text x={z.cx} y={z.cy + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff" fontFamily="var(--font-plex-mono), monospace">{z.n}</text>
        </g>
      ))}
      {/* price stamps */}
      {[
        [300, 330, "₹14k", "var(--color-forest)"],
        [340, 392, "₹9.5k", "var(--color-forest)"],
        [252, 340, "₹22k", "var(--color-tomato)"],
        [330, 262, "₹17k", "var(--color-mustard)"],
      ].map(([x, y, t, c]) => (
        <g key={String(t)} transform={`translate(${x} ${y})`}>
          <rect x="-26" y="-12" width="52" height="22" rx="2" fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth="1.5" />
          <rect x="-26" y="-12" width="5" height="22" fill={String(c)} />
          <text x="3" y="3" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-ink)" fontFamily="var(--font-plex-mono), monospace">{t}</text>
        </g>
      ))}
    </svg>
  );
}

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-paper text-ink md:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r-2 border-ink bg-paper-2 md:block">
        <FrontPage />
        <div className="absolute inset-x-0 top-0 border-b border-rule-strong bg-paper px-10 py-4">
          <Logo size={26} />
          <p className="kicker mt-1 text-[9px] text-ink-3">The Bengaluru rent paper · {editionDate()}</p>
        </div>
        <div className="absolute inset-x-8 bottom-8 border-[1.5px] border-ink bg-paper p-6 lift">
          <Kicker>Front page</Kicker>
          <p className="mt-1 font-display text-[40px] font-semibold leading-[1.02] tracking-[-0.02em]">
            The right home is the one that gives you time back.
          </p>
          <p className="mt-3 max-w-md text-[13.5px] leading-relaxed text-ink-2">
            Every rental, scored by real travel time to the places you go and judged against what similar homes nearby rent for.
          </p>
        </div>
      </aside>

      <main className="flex items-center justify-center bg-paper px-5 py-10">
        <div className="w-full max-w-sm animate-rise">
          <div className="mb-8 md:hidden">
            <Logo size={28} />
          </div>
          <Kicker>Account</Kicker>
          <h1 className="mt-1 border-b border-rule-strong pb-3 font-display text-[34px] font-semibold leading-[1.05] tracking-[-0.02em]">{title}</h1>
          <p className="mt-3 text-[13.5px] leading-relaxed text-ink-2">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}
