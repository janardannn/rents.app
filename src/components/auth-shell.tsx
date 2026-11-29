import Logo from "@/components/logo";

/** Only same-site paths are allowed as post-auth destinations (no open redirects). */
export function safeCallback(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  return raw;
}

export const authInput =
  "w-full rounded-xl border border-line bg-ink-2 px-3.5 py-3 text-sm text-fg outline-none transition placeholder:text-fg-3 focus:border-coral/60 focus:ring-4 focus:ring-coral/10";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-ink md:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-line md:block">
        {/* Abstract travel-time rings: the product's idea, drawn without a map */}
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <radialGradient id="glow" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#f75c5f" stopOpacity="0.35" />
              <stop offset="1" stopColor="#f75c5f" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="600" height="700" fill="#0c0b0e" />
          {Array.from({ length: 18 }).map((_, i) => (
            <path key={`h${i}`} d={`M0 ${i * 42} L600 ${i * 42 + 30}`} stroke="rgba(255,255,255,0.035)" />
          ))}
          {Array.from({ length: 16 }).map((_, i) => (
            <path key={`v${i}`} d={`M${i * 42} 0 L${i * 42 - 40} 700`} stroke="rgba(255,255,255,0.035)" />
          ))}
          {[
            { cx: 230, cy: 300, c: "#38bdf8", r: [70, 130, 190] },
            { cx: 390, cy: 380, c: "#a78bfa", r: [50, 95, 140] },
            { cx: 300, cy: 470, c: "#a3e635", r: [40, 80] },
          ].map(z =>
            z.r.map((r, i) => (
              <ellipse
                key={`${z.c}${r}`}
                cx={z.cx}
                cy={z.cy}
                rx={r * 1.12}
                ry={r * 0.92}
                fill={z.c}
                fillOpacity={0.05}
                stroke={z.c}
                strokeOpacity={i === z.r.length - 1 ? 0.7 : 0.25}
                strokeDasharray="5 5"
              />
            )),
          )}
          <circle cx="315" cy="385" r="120" fill="url(#glow)" />
          {[[230, 300, "#38bdf8"], [390, 380, "#a78bfa"], [300, 470, "#a3e635"]].map(([x, y, c]) => (
            <g key={String(c)}>
              <circle cx={x} cy={y} r="11" fill={String(c)} stroke="#fff" strokeWidth="3" />
            </g>
          ))}
          {[[300, 360, "₹14k"], [345, 410, "₹9.5k"], [262, 395, "₹22k"]].map(([x, y, t]) => (
            <g key={String(t)} transform={`translate(${x} ${y})`}>
              <rect x="-26" y="-13" width="52" height="24" rx="12" fill="#fff" />
              <text x="0" y="4" textAnchor="middle" fontSize="12" fontWeight="700" fill="#141217" fontFamily="system-ui">{t}</text>
            </g>
          ))}
        </svg>
        <div className="absolute inset-x-10 bottom-12">
          <p className="font-display text-4xl font-bold leading-[1.02] tracking-[-0.02em] text-fg">
            The right home is the one
            <br />
            <span className="text-coral">that gives you time back.</span>
          </p>
          <p className="mt-3 max-w-md text-sm text-fg-3">Every rental, scored by real travel time to the places you go and judged against what similar homes nearby rent for.</p>
        </div>
      </aside>

      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm animate-rise">
          <div className="mb-10">
            <Logo size={30} />
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.02em]">{title}</h1>
          <p className="mt-1.5 text-sm text-fg-2">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
