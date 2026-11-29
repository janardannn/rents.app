# rents.app — live where your life is

A map-first rental finder for Bengaluru (PGs, flats and shared rooms) built around one idea: **the right home is the one that gives you time back.**

Instead of searching by locality, you pin the places your days revolve around (office, college, gym, family, partner) and set the longest trip you'd accept to each. rents.app redraws the city by real travel time in weekday 9 AM traffic, intersects those zones into *your* zone, and ranks every home inside it by how well it fits your life and whether its rent is fair.

## What's on the map

- **Life anchors**: up to four places, each with a travel mode (drive with traffic, cycle, walk), a time limit and how often you go. Drag a pin or a slider and the zone reshapes live.
- **Your zone**: Mapbox isochrones per anchor, intersected with turf. Everything outside is dimmed; if your places are too far apart, the panel says so.
- **Life fit (0–100)**: commute time weighted by visit frequency, plus price fairness and metro access. The listing panel also turns commutes into *hours per month on the road*, compared with the best home in your zone.
- **Rent pulse**: each listing compared with the same type (and same BHK for flats) within 3 km. Price tags carry a green/amber/rose dot; the panel shows where the rent sits in the local spread.
- **Rent skyline**: 3D hexagons (~900 m) whose height and colour are the median rent per bed.
- **Namma Metro**: all 87 stations (Purple, Green, Yellow and the Pink Line opened 2026-11-14) with nearest-station walking time for every listing.
- **Living light**: the 3D basemap follows Bengaluru's clock (dawn, day, dusk, night), or pin a preset.
- **Owners list by dropping a pin**: address, nearest metro and "similar homes here rent for ₹X–₹Y" fill in automatically. Renters can switch to hosting in one step.
- Shareable URLs carry your places, filters and the open listing. Owner phone numbers are only revealed to signed-in users.

## Stack

Next.js 15 (App Router) · React 19 · Tailwind 4 · Mapbox GL v3 (Standard style) + Isochrone, Directions, Geocoding and Search Box APIs · Prisma 7 on Neon Postgres with PostGIS · NextAuth v5 (credentials) · Zod · turf.

## Getting started

```bash
cp .env.example .env      # DATABASE_URL (Neon + PostGIS), NEXT_PUBLIC_MAPBOX_TOKEN, AUTH_SECRET
npm install
npm run db:migrate        # prisma migrate deploy
npm run db:demo           # optional: ~385 demo listings across 40 localities + metro backfill
npm run dev
```

The Mapbox token is a public `pk.` token; it needs access to the Isochrone, Directions, Geocoding v6 and Search Box APIs (all on by default).

| Script | What it does |
| --- | --- |
| `npm run db:migrate` | Applies Prisma migrations |
| `npm run db:demo` | (Re)creates deterministic demo listings and 14 demo owners, fills nearest-metro data for every listing |
| `npm run db:demo:remove` | Deletes every demo row (ids start with `demo_`) |

Demo owners sign in as `demo.owner01@rents.app` … `demo.owner14@rents.app` with the seed password from `prisma/seed.sql`. Demo photos come from picsum.photos and are placeholders.

## Code map

- `src/components/atlas/` — the whole app surface: `atlas.tsx` (state, URL sync, data loading), `atlas-map.tsx` (Mapbox layers, canvas-drawn price tags, routes animation), `life-dock.tsx`, `listing-drawer.tsx`, `list-place.tsx`, `intro.tsx`
- `src/lib/anchors.ts` — anchors, URL encoding, isochrone/route fetching (rush-hour `depart_at`)
- `src/lib/life-fit.ts` — commute estimates from nested contours, rent verdicts, fit score
- `src/lib/listing-query.ts` — shared SQL for filters and the comparable-rent join
- `src/app/api/` — `listings/bbox` (map), `listings/[id]` (detail + rent spread), `insights/skyline`, `insights/pulse`, `me/host`
- `src/data/metro-stations.json` — station list, © OpenStreetMap contributors (ODbL)

`/search?…` links from the previous version redirect to the map with their filters.
