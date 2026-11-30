# rents.app — next level plan (overnight build, 2026-11-30)

The loop (cron job, :13/:43) reads this file, picks the next unchecked item, builds,
verifies in the preview (`rents-app` on :3094), ticks it, commits + pushes to
`feat/life-atlas` (no AI attribution). Stop at 09:00 IST or when everything is ticked.

## Thesis — "the city's rental memory"

Zillow won because it owned data nobody else had (Zestimate). In Bengaluru the missing
data isn't listings, it's **what renters know**: what people actually pay, whether a
landlord returns deposits, how the water is, what the commute really costs at 9 AM.
The #1 renter pain in 2025–26 press/Reddit is deposit deductions (₹1L deposit → ₹19.6k
returned; ₹1.75L withheld "for maintenance"), then water, landlord rules (no non-veg,
no bachelors, visitor bans), brokers posing as owners, ghost listings. No Bengaluru
platform tracks landlords/buildings (RentKarma is national + thin).

So rents.app becomes three things on one map:
1. **Find** — life anchors, rush-hour zones, life fit (built).
2. **Know** — community truth: Tenant Reports (rent paid, deposit returned, hike,
   landlord, water), Street Notes (water/power/flood/safety/food/questions), ghost reports.
3. **Decide** — shortlist + friends vote, compare, true monthly cost, visit-day route,
   negotiation message, traffic time machine.
And a reason to come back when *not* moving: "Is my rent fair?" + the rent index.

## Design direction — "City Paper" by day, "Blueprint" by night

Kill the dark-glass/gradient/coral-glow look (reads as AI template). New identity:
a printed city guide / classifieds broadsheet.
- Paper `#f3eee4`, card `#fbf8f2`, ink `#1b1916`, hairline rules `#d6cdbd`;
  risograph inks: tomato `#e2492f` (brand), cobalt `#2b59c3`, forest `#1e7a50`,
  mustard `#d99a1b`, plum `#7a3fa0`, teal `#0f8b8d`.
- Night = blueprint: navy paper `#0e1a2b`, ink `#e6edf7`, rules `#24405f`.
  Theme follows the traffic clock (time machine) — 19:00–06:00 is blueprint.
- Type: Fraunces (display serif), Schibsted Grotesk (UI — a newsroom grotesk),
  IBM Plex Mono (figures, prices, ledger).
- Square-ish corners (2–6px), 1px rules, hard offset shadows (`3px 3px 0 ink`),
  no blur, no glow, no gradients. Small caps section labels. Stamps, not pills.
- Masthead: wordmark · "Bengaluru Edition · Mon 30 Nov" · section tabs · actions.
  Ticker under it: locality rent index vs city median (▲/▼).
- Map: Standard style `theme: monochrome` → greyscale city; zones as hatched
  risograph fills (canvas `fill-pattern`); outside-zone wash in paper colour;
  price tags as slightly rotated ink stamps; anchors as circled numerals.

## Build checklist

### Foundation
- [x] Plan + research (this file)
- [x] Schema migration 0003: tenant_reports, street_notes (+votes, replies), boards
      (+votes), listing_flags; listing columns allows[], pgGender, waterSource,
      powerBackup. Demo seed for all of it (tagged demo_*), honest "sample data" note.
- [x] Design system: tokens (day/night), fonts, ui primitives (Button, Chip, Stamp,
      Field, SectionHead, Empty), masthead + ticker, section layout shell, mobile sheet.
- [x] Restyle existing surfaces: Homes section (anchors, filters, results), listing
      article (drawer), list-your-place, intro, auth pages.
- [x] Map restyle: monochrome base, hatched zones, paper wash mask, stamp tags,
      numeral anchors, theme-aware layers.

### Know (community)
- [x] Tenant Reports API + "Is my rent fair?" check (percentile vs listings+reports,
      verdict, one-tap contribute, share text) + Ledger section (feed, locality
      aggregates: median rent, avg hike, deposit-return rate) + map layer.
- [x] Street Notes API + Streets section (categories, top/new, upvote, replies for
      questions, drop-a-note on map) + map layer.
- [x] Listing article: "What neighbours say" (notes ≤600 m, reports ≤1 km: deposit
      return %, water rating) + "Still available?" flags (rented / fake / broker).

### Decide
- [x] House rules + practical facts: allows (bachelors, couples, non-veg, pets,
      visitors), PG gender, water source, power backup → filters, card marks, owner form.
- [x] Shortlist (local) + shared board link `?board=CODE` with friends' votes/comments
      + compare table.
- [x] Visit day planner: optimized round trip (Mapbox Optimization v1, roundtrip=true,
      source=first) from an anchor through shortlisted homes, start time, ETAs, route
      on map, WhatsApp each owner with a slot.
- [x] Time machine: weekday clock 06:00–23:00 drives depart_at for zones + routes,
      map light and paper/blueprint theme; play button; "reach shrinks X% at 6 PM".
- [x] True monthly cost (rent + maintenance + utilities + commute ₹) and
      negotiation message (data-backed, WhatsApp prefill).
- [x] "New since your last visit" stamps + count.

### Ship
- [ ] Production build, smoke test desktop + mobile, README update, push.
