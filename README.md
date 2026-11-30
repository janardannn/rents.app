# rents.app — the Bengaluru rent paper

A map-first rental app for Bengaluru (PGs, flats, shared rooms) built on one idea: **the right home is the one that gives you time back** — and on the data only renters have: what people actually pay, whether landlords return deposits, how the water is, what the commute really costs at 9 AM.

It looks like a printed city guide, not a dashboard: newsprint paper, ink, risograph spot colours. After 7 PM on the weekday clock the whole paper turns into a navy blueprint.

## Sections

**Homes — find by your life.** Pin up to four places (work, college, gym, family, partner) with a time limit, travel mode and frequency. Mapbox isochrones in real weekday traffic are intersected into your zone; everything outside is washed out. Homes are ranked by life fit (commute weighted by frequency, fair rent, metro). The **weekday clock** re-measures every drive zone and route for any hour ("your reach is 34% smaller at 6 PM") and sets the map's light and theme.

**Ledger — what Bengaluru actually pays.** Anonymous tenant reports: rent paid, deposit outcome and deductions, last hike, landlord and water ratings. **Is my rent fair?** compares your rent with listings + reports of the same type within 3 km ("you pay ₹4,500 less than 77% of similar homes"). Deposit league by area and a receipt-style feed.

**Streets — what the neighbours know.** Notes pinned to the map — water, power cuts, flooding, safety, noise, food, green, transit, tips, questions — with upvotes and answer threads.

**Shortlist — decide together.** Heart homes anywhere, compare them side by side, share a board link where flatmates and family vote and comment, and plan a visit day as an optimised round trip.

Every listing article has: the facts (incl. water source, power backup, house rules: bachelors / couples / non-veg / pets / visitors), commute at the clock's hour and hours per month on the road, **true monthly cost** (utilities, tanker water, fuel or cabs) and move-in cash, rent vs the local spread with a **data-backed negotiation message**, what the neighbours say, and "already rented / fake / broker posing as owner" flags. Owner phone numbers are only shown to signed-in users. Owners list a place by dropping a pin and get local price guidance.

Plus: rent skyline (3D hexes of median rent per bed), all 87 Namma Metro stations, a rent-index ticker, "new since your last visit" stamps, and shareable URLs that carry your places, filters, section and open listing.

## Stack

Next.js 15 (App Router) · React 19 · Tailwind 4 · Mapbox GL v3 (Standard style, monochrome) + Isochrone, Directions, Optimization, Geocoding and Search Box APIs · Prisma 7 on Neon Postgres with PostGIS · NextAuth v5 (credentials) · Zod · turf.

## Getting started

```bash
cp .env.example .env      # DATABASE_URL (Neon + PostGIS), NEXT_PUBLIC_MAPBOX_TOKEN, AUTH_SECRET
npm install
npm run db:migrate        # prisma migrate deploy
npm run db:demo           # optional demo data (see below)
npm run dev
```

The Mapbox token is a public `pk.` token with the default scopes.

| Script | What it does |
| --- | --- |
| `npm run db:migrate` | Applies Prisma migrations |
| `npm run db:demo` | (Re)creates deterministic demo data: ~385 listings across 40 localities, 14 owners, ~256 tenant reports, ~188 street notes; backfills metro + house-rule data for every listing |
| `npm run db:demo:remove` | Deletes every demo row (ids start with `demo_`) |

Demo owners sign in as `demo.owner01@rents.app` … `demo.owner14@rents.app` with the seed password from `prisma/seed.sql`. Demo photos come from picsum.photos; demo reports and notes are generated samples, labelled as such in the app.

## Code map

- `src/components/atlas/atlas.tsx` — the shell: state, URL sync, weekday clock, sections, map wiring
- `src/components/atlas/atlas-map.tsx` — Mapbox layers and canvas-drawn stamps, seals, stickers, hatches (day/night palettes)
- `src/components/shell/masthead.tsx` — masthead + rent-index ticker
- `src/components/sections/{ledger,streets,shortlist}` — community and decision sections; `context.ts` is the section ↔ shell contract
- `src/components/ui/kit.tsx` — the "City Paper" UI kit; tokens in `src/app/globals.css`
- `src/lib/anchors.ts` (places, isochrones/routes with `departAt(hour)`), `life-fit.ts` (scoring), `listing-query.ts` (shared SQL), `shortlist.ts` (local store)
- `src/app/api/` — listings (bbox, detail, batch, flags, neighbours), reports (+ fair), notes (+ votes, replies), boards (+ votes), insights (skyline, pulse, ticker)
- `src/data/metro-stations.json` — station list, © OpenStreetMap contributors (ODbL)
- `docs/next-level-plan.md` — the product thesis and build checklist
