#!/usr/bin/env node
// Demo listings across Bengaluru so the map, rent pulse and skyline have something to chew on.
//
//   npm run db:demo          (re)creates ~385 demo listings, 14 owners, ~256 tenant reports,
//                            ~188 street notes; backfills metro + house-rule data
//   npm run db:demo:remove   deletes every demo row (ids start with "demo_")
//
// Deterministic: the same seed always produces the same listings. Demo owners log in with
// demo.owner01@rents.app … demo.owner14@rents.app and the seed password ("password123").

import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set (run with --env-file=.env)");
  process.exit(1);
}
const sql = neon(url);
const stations = JSON.parse(readFileSync(new URL("../src/data/metro-stations.json", import.meta.url), "utf8"));

// ---------- helpers ----------

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261130);
const pick = arr => arr[Math.floor(rand() * arr.length)];
const between = (lo, hi) => lo + rand() * (hi - lo);
const int = (lo, hi) => Math.floor(between(lo, hi + 1));
const gauss = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
const round500 = n => Math.max(1000, Math.round(n / 500) * 500);
const sample = (arr, n) => [...arr].sort(() => rand() - 0.5).slice(0, n);

function haversine(a, b) {
  const r = d => (d * Math.PI) / 180;
  const h = Math.sin(r(b[1] - a[1]) / 2) ** 2 + Math.cos(r(a[1])) * Math.cos(r(b[1])) * Math.sin(r(b[0] - a[0]) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}
function nearestMetro(lng, lat) {
  let best = stations[0], bestD = Infinity;
  for (const s of stations) {
    const d = haversine([lng, lat], [s.lng, s.lat]);
    if (d < bestD) { bestD = d; best = s; }
  }
  return { name: best.name, distance: Math.round(bestD), walk: Math.max(1, Math.round((bestD * 1.3) / 80)) };
}
function jitter([lat, lng], radius) {
  const r = radius * Math.sqrt(rand());
  const a = rand() * 2 * Math.PI;
  return [lng + (r * Math.cos(a)) / (111320 * Math.cos((lat * Math.PI) / 180)), lat + (r * Math.sin(a)) / 110540];
}

// ---------- the city ----------
// tier: 0 premium, 1 upper-mid, 2 value. [lat, lng] centres sit off lakes; radius in metres.

const LOCALITIES = [
  ["Koramangala", 0, [12.9352, 77.6245], 900, "Sony World Signal"],
  ["Indiranagar", 0, [12.9719, 77.6412], 900, "100 Feet Road"],
  ["HSR Layout", 0, [12.9116, 77.6474], 900, "27th Main"],
  ["Domlur", 0, [12.961, 77.6387], 600, "Domlur flyover"],
  ["Ulsoor", 0, [12.976, 77.629], 500, "Ulsoor Lake"],
  ["Richmond Town", 0, [12.965, 77.604], 700, "Brigade Road"],
  ["Frazer Town", 0, [12.998, 77.615], 700, "Mosque Road"],
  ["Bellandur", 1, [12.9235, 77.68], 700, "the ORR tech parks"],
  ["Sarjapur Road", 1, [12.91, 77.687], 900, "Wipro junction"],
  ["Whitefield", 1, [12.9698, 77.75], 1200, "ITPL"],
  ["Marathahalli", 1, [12.9562, 77.701], 800, "Marathahalli bridge"],
  ["Brookefield", 1, [12.966, 77.718], 700, "Brookefield Mall"],
  ["Jayanagar", 1, [12.9285, 77.583], 800, "4th Block complex"],
  ["Malleshwaram", 1, [13.0035, 77.571], 800, "Sampige Road"],
  ["Basavanagudi", 1, [12.9422, 77.5735], 700, "Gandhi Bazaar"],
  ["BTM Layout", 1, [12.9166, 77.6101], 800, "Udupi Garden"],
  ["Kalyan Nagar", 1, [13.028, 77.64], 700, "HRBR Layout"],
  ["Hebbal", 1, [13.04, 77.605], 600, "Manyata Tech Park"],
  ["JP Nagar", 1, [12.9063, 77.5857], 900, "Mini Forest"],
  ["Banaswadi", 1, [13.014, 77.651], 600, "Banaswadi railway station"],
  ["CV Raman Nagar", 1, [12.985, 77.663], 700, "Bagmane Tech Park"],
  ["Electronic City", 2, [12.8452, 77.6602], 1200, "Infosys campus"],
  ["Yelahanka", 2, [13.1007, 77.5963], 1000, "Yelahanka New Town"],
  ["Kengeri", 2, [12.908, 77.485], 900, "Kengeri satellite town"],
  ["KR Puram", 2, [13.007, 77.695], 800, "KR Puram station"],
  ["Vijayanagar", 2, [12.9719, 77.53], 800, "Vijayanagar metro"],
  ["Banashankari", 2, [12.9255, 77.5468], 900, "BSK 2nd Stage"],
  ["Bannerghatta Road", 2, [12.89, 77.597], 900, "Meenakshi Mall"],
  ["Rajajinagar", 2, [12.991, 77.5525], 800, "Orion Mall"],
  ["Thanisandra", 2, [13.056, 77.633], 800, "Thanisandra Main Road"],
  ["Hennur", 2, [13.045, 77.645], 700, "Hennur Cross"],
  ["RT Nagar", 2, [13.021, 77.595], 700, "RT Nagar main road"],
  ["Mahadevapura", 2, [12.989, 77.696], 700, "Phoenix Marketcity"],
  ["Hoodi", 2, [12.992, 77.715], 700, "Hoodi metro"],
  ["Begur", 2, [12.878, 77.626], 800, "Begur Road"],
  ["Kudlu Gate", 2, [12.889, 77.645], 600, "Kudlu Gate metro"],
  ["Uttarahalli", 2, [12.905, 77.545], 800, "Uttarahalli main road"],
  ["Nagarbhavi", 2, [12.96, 77.51], 800, "NLSIU"],
  ["Jalahalli", 2, [13.035, 77.53], 800, "Peenya industrial area"],
  ["Sahakar Nagar", 2, [13.062, 77.588], 700, "Sahakar Nagar market"],
];

const PER_BED = {
  FLAT: [17000, 12500, 8500],
  PG: [12500, 9500, 7000],
  SHARED: [11000, 8500, 6500],
};
const COUNT_BY_TIER = [14, 11, 7];
const BHK_FACTOR = { 1: 1.3, 2: 1.9, 3: 2.65, 4: 3.4 };
const AREA = { 1: [550, 720], 2: [1000, 1280], 3: [1450, 1850], 4: [2200, 2900] };

const AMENITIES = {
  FLAT: ["Lift", "Power Backup", "Covered Parking", "Security", "Gym", "Swimming Pool", "Clubhouse", "Gated Society", "Balcony", "Piped Gas", "Water Purifier", "CCTV", "Play Area", "Pet Friendly"],
  PG: ["WiFi", "Meals", "Laundry", "Housekeeping", "AC", "Power Backup", "CCTV", "Geyser", "Attached Bathroom", "Biometric Entry"],
  SHARED: ["WiFi", "Washing Machine", "Fridge", "Kitchen Access", "Balcony", "Power Backup", "Housekeeping", "Attached Bathroom"],
};

const OWNERS = [
  ["Anita Rao", "INDIVIDUAL"], ["Suresh Gowda", "INDIVIDUAL"], ["Meera Iyer", "INDIVIDUAL"], ["Farhan Ali", "INDIVIDUAL"],
  ["Lakshmi Narayan", "INDIVIDUAL"], ["Kiran Shetty", "INDIVIDUAL"], ["Divya Menon", "INDIVIDUAL"], ["Rohit Bansal", "INDIVIDUAL"],
  ["Shalini Das", "INDIVIDUAL"], ["Nest Realty", "BROKER"], ["Urban Keys", "BROKER"], ["Harsha Properties", "BROKER"],
  ["Metro Homes Desk", "BROKER"], ["Vikram (broker)", "BROKER"],
].map(([name, ownerType], i) => {
  const n = String(i + 1).padStart(2, "0");
  return { id: `demo_owner_${n}`, name, ownerType, email: `demo.owner${n}@rents.app`, phone: `90000000${n}` };
});
const SEED_PASSWORD_HASH = "$2b$12$kHtGnvh2Blgm/M1kMidtXOZjus65N/SIcy89DoEhTeaHapQY6dTZa"; // "password123", same as prisma/seed.sql

function makeListing(i, [locName, tier, centre, radius, landmark]) {
  const roll = rand();
  const type = roll < 0.47 ? "FLAT" : roll < 0.8 ? "PG" : "SHARED";
  const bhk = type === "PG" ? null : pick([1, 1, 2, 2, 2, 2, 3, 3, 4]);
  const local = 1 + ((locName.length * 7) % 13 - 6) / 100; // fixed per-locality character, ±6%
  let perBed = PER_BED[type][tier] * local * (1 + gauss() * 0.08);
  const deal = rand();
  if (deal < 0.12) perBed *= 0.78;
  else if (deal > 0.91) perBed *= 1.3;
  const rent = round500(type === "FLAT" ? perBed * BHK_FACTOR[bhk] : perBed);

  const [lng, lat] = jitter(centre, radius);
  const metro = nearestMetro(lng, lat);
  const owner = type === "FLAT" && tier === 0 && rand() < 0.5 ? pick(OWNERS.slice(9)) : pick(OWNERS);
  const furnishing =
    type === "PG" ? "FURNISHED" : type === "SHARED" ? (rand() < 0.7 ? "FURNISHED" : "SEMI_FURNISHED") : pick(["SEMI_FURNISHED", "SEMI_FURNISHED", "UNFURNISHED", "FURNISHED"]);
  const totalFloors = type === "FLAT" ? int(3, 18) : int(2, 5);
  const amenities = sample(AMENITIES[type], int(3, 7));
  const createdDaysAgo = int(0, 45);
  const id = `demo_${String(i).padStart(4, "0")}`;
  const metroLine = metro.walk <= 12 ? ` ${metro.walk} min walk to ${metro.name} metro.` : "";

  let title, description;
  if (type === "FLAT") {
    title = `${bhk} BHK ${pick(["sunny", "spacious", "airy", "corner", "garden-facing", "newly painted", "quiet", "family-friendly", "modern"])} flat in ${locName}`;
    description = `${pick(["Well-kept", "Bright", "Recently renovated", "Vastu-compliant", "East-facing"])} ${bhk} BHK on floor ${int(0, totalFloors)} of ${totalFloors}, close to ${landmark}. ${pick(["Good cross-ventilation and natural light.", "Modular kitchen with chimney.", "Wardrobes in every bedroom.", "Two balconies with a view of the road.", "Covered car parking included."])}${metroLine} ${pick(["Families and working professionals welcome.", "Bachelors allowed.", "Owner stays in the same building.", "Society has 24x7 security."])}`;
  } else if (type === "PG") {
    title = `${pick(["Co-living", "Ladies", "Gents", "Unisex"])} PG ${pick(["with meals", "near the metro", "with AC rooms", "for working professionals", "with housekeeping"])} in ${locName}`;
    description = `${pick(["Single and twin sharing rooms", "Private rooms with attached bathrooms", "Double sharing rooms"])} near ${landmark}. ${pick(["Three meals a day, veg and non-veg.", "Breakfast and dinner included.", "South and North Indian food."])} ${pick(["WiFi, laundry and weekly housekeeping included.", "Power backup and RO water.", "No curfew; biometric entry."])}${metroLine}`;
  } else {
    title = pick([`Room in a shared ${bhk} BHK, ${locName}`, `Flatmate wanted, ${locName}`, `Private room in ${bhk} BHK near ${landmark}`]);
    description = `${pick(["Furnished private room", "Room with attached bathroom", "Big room with balcony access"])} in a ${bhk} BHK shared with ${pick(["two working professionals", "one software engineer", "a designer and a doctor", "two students"])}. ${pick(["Common kitchen and living room.", "Cook comes twice a day; split costs.", "Maid and WiFi split equally."])}${metroLine}`;
  }

  return {
    id,
    title,
    description,
    rent,
    deposit: rent * (type === "FLAT" ? pick([5, 6, 6, 8, 10]) : type === "PG" ? pick([1, 1, 2]) : pick([2, 3])),
    maintenance: type === "FLAT" ? pick([0, 1500, 2000, 2500, 2500, 3000, 3500, 4000, 5000]) : type === "SHARED" ? pick([0, 500, 1000, 1500]) : 0,
    propertyType: type,
    furnishing,
    bedrooms: type === "FLAT" ? bhk : null,
    bathrooms: type === "FLAT" ? Math.max(1, bhk - int(0, 1)) : type === "SHARED" ? int(1, 2) : 1,
    floor: int(0, totalFloors),
    totalFloors,
    area: type === "FLAT" ? int(...AREA[bhk]) : type === "PG" ? int(100, 180) : int(120, 220),
    amenities,
    availableFrom: new Date(Date.now() + int(-15, 45) * 86400000).toISOString(),
    address: `${pick(["1st", "2nd", "3rd", "4th", "5th", "6th", "8th", "11th"])} ${pick(["Cross", "Main", "Block", "Stage"])}, ${locName}, Bengaluru`,
    lng,
    lat,
    images: ["a", "b", "c", "d"].slice(0, int(2, 4)).map(s => `https://picsum.photos/seed/${id}${s}/800/600`),
    metro,
    userId: owner.id,
    createdAt: new Date(Date.now() - createdDaysAgo * 86400000 - int(0, 86400) * 1000).toISOString(),
  };
}


// ---------- community: house rules, tenant reports, street notes ----------
// Water and flooding profiles follow well-known city patterns: the old core is on Cauvery
// supply, the eastern/ORR belt leans on borewells and tankers, low-lying stretches flood.
const CAUVERY = new Set(["Koramangala", "Indiranagar", "Domlur", "Ulsoor", "Richmond Town", "Frazer Town", "Jayanagar", "Malleshwaram", "Basavanagudi", "Rajajinagar", "Vijayanagar", "RT Nagar", "Banashankari", "JP Nagar", "BTM Layout", "CV Raman Nagar", "Sahakar Nagar"]);
const TANKER = new Set(["Bellandur", "Sarjapur Road", "Whitefield", "Marathahalli", "Brookefield", "Mahadevapura", "Hoodi", "Thanisandra", "Hennur", "KR Puram", "Electronic City", "Begur", "Kudlu Gate"]);
const FLOODS = new Set(["Bellandur", "Sarjapur Road", "Mahadevapura", "BTM Layout", "HSR Layout", "Hebbal", "Marathahalli", "KR Puram", "Begur"]);
const TRADITIONAL = new Set(["Jayanagar", "Basavanagudi", "Malleshwaram", "Rajajinagar", "Banashankari"]);

function nearestLocality(lng, lat) {
  let best = LOCALITIES[0], bestD = Infinity;
  for (const loc of LOCALITIES) {
    const d = haversine([lng, lat], [loc[2][1], loc[2][0]]);
    if (d < bestD) { bestD = d; best = loc; }
  }
  return best;
}
const chance = p => rand() < p;
const waterFor = name =>
  CAUVERY.has(name) ? (chance(0.8) ? "CAUVERY" : "MIXED") : TANKER.has(name) ? pick(["TANKER", "TANKER", "BOREWELL", "BOREWELL", "MIXED"]) : pick(["CAUVERY", "MIXED", "BOREWELL"]);

/** Fills house rules / water / power for every listing still missing them (demo and original seed). */
async function backfillRules() {
  const rows = await sql`SELECT id, title, "propertyType", ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat FROM listings WHERE "waterSource" IS NULL`;
  const updates = rows.map(r => {
    const [name, tier] = nearestLocality(r.lng, r.lat);
    const trad = TRADITIONAL.has(name);
    const allows = [];
    if (r.propertyType === "PG") {
      allows.push("bachelors");
      if (chance(0.3)) allows.push("visitors");
      if (chance(0.55)) allows.push("non_veg");
    } else {
      if (chance(trad ? 0.45 : 0.72)) allows.push("bachelors");
      if (chance(0.6)) allows.push("couples");
      if (chance(trad ? 0.4 : 0.68)) allows.push("non_veg");
      if (chance(0.24)) allows.push("pets");
      if (chance(0.55)) allows.push("visitors");
    }
    const t = String(r.title).toLowerCase();
    const pgGender = r.propertyType !== "PG" ? null : t.includes("ladies") ? "FEMALE" : t.includes("gents") ? "MALE" : "ANY";
    const powerBackup = r.propertyType === "PG" ? pick(["FULL", "FULL", "PARTIAL"]) : tier === 0 ? pick(["FULL", "FULL", "PARTIAL"]) : pick(["FULL", "PARTIAL", "PARTIAL", "NONE"]);
    return { id: r.id, allows, pgGender, waterSource: waterFor(name), powerBackup };
  });
  for (let i = 0; i < updates.length; i += 150) {
    await sql.query(
      `UPDATE listings l SET allows = v.allows, "pgGender" = v."pgGender", "waterSource" = v."waterSource", "powerBackup" = v."powerBackup"
       FROM jsonb_to_recordset($1::jsonb) AS v(id text, allows text[], "pgGender" text, "waterSource" text, "powerBackup" text)
       WHERE l.id = v.id`,
      [JSON.stringify(updates.slice(i, i + 150))],
    );
  }
  console.log(`backfilled house rules for ${updates.length} listings`);
}

const FIRST = ["Aditi", "Rahul", "Sneha", "Karthik", "Priyanka", "Arjun", "Meghana", "Vivek", "Nisha", "Rohan", "Ananya", "Siddharth", "Pooja", "Imran", "Lakshmi", "Deepak", "Tanvi", "Manoj", "Shreya", "Varun", "Fatima", "Kiran", "Divya", "Abhishek"];
const handle = () => (chance(0.35) ? pick(["Resident", "Neighbour", "Tenant", "Local"]) + ` · ${int(1, 7)} yrs here` : `${pick(FIRST)} · ${pick(["lives here", "moved here " + int(2019, 2026), "renting nearby", "local"])}`);

const REPORT_NOTES = {
  FULL: ["Got the full deposit back within a week. Rare in this city.", "Landlord did a quick walkthrough and returned everything.", "Full refund, though I had to follow up three times.", "Owner was fair: returned all of it, no painting charge."],
  PARTIAL: ["Deducted for painting even after only 14 months.", "Cut {cut} for 'deep cleaning' with no bills shown.", "Kept {cut} citing wall damage that was there when I moved in. Take move-in photos.", "Painting plus 'maintenance' came to {cut}. Negotiated half of it back."],
  NONE: ["Deposit never returned. Owner stopped answering after I moved out.", "Landlord claimed repairs ate the entire deposit."],
  NOT_YET: ["Landlord fixes things the same day. Good so far.", "Rent goes up {hike}% every renewal without discussion.", "Visitors are restricted after 10 pm by the association.", "Water tanker ₹800–₹1,200 twice a month in April and May.", "Quiet lane, but the owner lives downstairs and notices everything.", "Maintenance went up ₹1,000 this year with no notice."],
};

async function insertReports() {
  const counts = [9, 7, 5];
  const reports = [];
  let n = 0;
  for (const [name, tier, centre, radius] of LOCALITIES) {
    const culture = 0.75 + ((name.length * 13) % 9) / 30; // how deposit-friendly landlords here tend to be
    for (let k = 0; k < counts[tier]; k++) {
      const roll = rand();
      const type = roll < 0.55 ? "FLAT" : roll < 0.8 ? "PG" : "SHARED";
      const bhk = type === "FLAT" ? pick([1, 2, 2, 2, 3, 3]) : null;
      const perBed = PER_BED[type][tier] * (0.92 + gauss() * 0.09);
      const rent = round500(type === "FLAT" ? perBed * BHK_FACTOR[bhk] : perBed);
      const deposit = rent * (type === "FLAT" ? pick([5, 6, 6, 8, 10]) : type === "PG" ? 1 : pick([2, 3]));
      const past = chance(0.6);
      let outcome = "NOT_YET", deducted = null;
      if (past) {
        const r = rand() * culture;
        outcome = r > 0.43 ? "FULL" : r > 0.07 ? "PARTIAL" : "NONE";
        if (outcome === "PARTIAL") deducted = Math.round((deposit * between(0.08, 0.55)) / 500) * 500;
        if (outcome === "NONE") deducted = deposit;
      }
      const landlord = outcome === "FULL" ? int(4, 5) : outcome === "PARTIAL" ? int(2, 4) : outcome === "NONE" ? int(1, 2) : int(2, 5);
      const water = CAUVERY.has(name) ? int(4, 5) : TANKER.has(name) ? int(1, 3) : int(3, 4);
      const hike = past ? null : pick([5, 5, 7, 8, 10, 10, 10, 12, 15]);
      let note = null;
      if (chance(0.6)) note = pick(REPORT_NOTES[outcome]).replace("{cut}", "₹" + (deducted ?? 15000).toLocaleString("en-IN")).replace("{hike}", String(hike ?? 10));
      const [lng, lat] = jitter(centre, radius);
      reports.push({
        id: `demo_r${String(++n).padStart(4, "0")}`, lng, lat, locality: name, type, bhk, rent, deposit,
        maintenance: type === "FLAT" ? pick([0, 1500, 2000, 2500, 3000, 4000]) : 0,
        movedInYear: past ? int(2019, 2024) : int(2023, 2026), hike, outcome, deducted, landlord, water, note,
        createdAt: new Date(Date.now() - int(0, 120) * 86400000 - int(0, 86400) * 1000).toISOString(),
      });
    }
  }
  for (let i = 0; i < reports.length; i += 60) {
    await sql.query(
      `INSERT INTO tenant_reports (id, "clientKey", location, locality, "propertyType", bedrooms, rent, deposit, maintenance,
         "movedInYear", "lastHikePct", "depositOutcome", "depositDeducted", "landlordRating", "waterRating", note, "createdAt")
       SELECT v.id, 'demo', ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography, v.locality, v.type::"PropertyType", v.bhk, v.rent,
              v.deposit, v.maintenance, v."movedInYear", v.hike, v.outcome::"DepositOutcome", v.deducted, v.landlord, v.water, v.note, v."createdAt"
       FROM jsonb_to_recordset($1::jsonb) AS v(id text, lng float8, lat float8, locality text, type text, bhk int, rent int, deposit int,
         maintenance int, "movedInYear" int, hike int, outcome text, deducted int, landlord int, water int, note text, "createdAt" timestamp)`,
      [JSON.stringify(reports.slice(i, i + 60))],
    );
  }
  console.log(`inserted ${reports.length} demo tenant reports`);
}

const NOTE_TEMPLATES = {
  WATER: ["Cauvery supply every alternate day here; most buildings have a sump, so it's fine.", "Borewell went dry last April. Tankers were ₹1,200 a load. Ask owners about summer.", "Water is hard here: buy a softener or your taps will scale up in months.", "Society runs entirely on tankers in summer and splits the cost into maintenance.", "Ask for the BWSSB bill before signing. Some owners overcharge for water."],
  POWER: ["Short power cuts most evenings during the monsoon. Check for inverter backup.", "Rarely lose power on this side; BESCOM line was upgraded last year.", "Frequent 1–2 hour outages in summer afternoons. WFH folks, get a UPS."],
  FLOOD: ["The underpass floods knee-deep after heavy rain. Avoid ground-floor flats on the low side.", "Main road waterlogs every October. Two-wheelers get stuck; plan a different route.", "Basement parking flooded twice in 2025. Ask the society about drainage work."],
  SAFETY: ["Main road is well-lit and busy till midnight. Inner cross roads get quiet after 10.", "Stray dogs on the inner lanes at night. Walk the main road if you're out late.", "Gated layouts here have guards at night; independent houses don't."],
  NOISE: ["Metro construction on the main road: drilling till 9 pm on weekdays.", "Flight path noise in the early morning. You get used to it.", "Quiet residential lanes; the only noise is the morning vegetable cart."],
  FOOD: ["Darshini on the corner does ₹40 breakfasts. Best idli for a kilometre.", "Loads of cloud kitchens here: delivery takes 15 minutes, any cuisine.", "Sunday market sells fresh vegetables for half the supermarket price."],
  GREEN: ["Lake walking loop is about 3 km and lovely before 7 am.", "Small park with an open gym two lanes in. Busy with families in the evening.", "Tree-lined streets keep it a couple of degrees cooler in summer."],
  TRANSIT: ["{metro} metro is a {walk} min walk; the feeder bus runs every 15 min at peak.", "Autos refuse short trips here at peak hour. Bike taxis are quicker.", "BMTC buses to the ORR every 10 minutes from the main road stop."],
  TIP: ["Landlords here usually ask 6 months' deposit, but many settle for 4 if you push.", "Take dated photos of every wall at move-in. Deposit deductions are common.", "Brokers pose as owners on most apps here. Ask for the EB bill in the owner's name.", "Maintenance is often ₹3–4/sqft in gated communities here. Ask before signing."],
  QUESTION: ["How bad is the water situation here in April–May?", "Is it safe to walk back from {metro} metro after 11 pm?", "Does this area flood during the monsoon? Looking at a ground-floor flat.", "Any bachelor-friendly owners around here? Most say families only."],
};
const REPLIES = ["Lived here 3 years: summer is tough, but sumps get you through.", "Fine on the main road. I'd avoid the inner lanes late at night.", "Yes, the low side floods. Upper floors are fine.", "Try the lanes behind the main road; owners there are more relaxed.", "Ask the security guard: they know which buildings get tankers."];

async function insertNotes() {
  const counts = [6, 5, 4];
  const notes = [];
  const replies = [];
  let n = 0;
  for (const [name, tier, centre, radius] of LOCALITIES) {
    for (let k = 0; k < counts[tier]; k++) {
      const weights = { WATER: TANKER.has(name) ? 4 : 1.5, POWER: 1, FLOOD: FLOODS.has(name) ? 3 : 0.2, SAFETY: 1.3, NOISE: 0.9, FOOD: 1.5, GREEN: 1, TRANSIT: 1.4, TIP: 1.8, QUESTION: 1.6 };
      const total = Object.values(weights).reduce((a, b) => a + b, 0);
      let r = rand() * total, cat = "TIP";
      for (const [c, w] of Object.entries(weights)) { if ((r -= w) <= 0) { cat = c; break; } }
      const [lng, lat] = jitter(centre, radius);
      const m = nearestMetro(lng, lat);
      const body = pick(NOTE_TEMPLATES[cat]).replace("{metro}", m.name).replace("{walk}", String(Math.min(m.walk, 25)));
      const id = `demo_n${String(++n).padStart(4, "0")}`;
      const reps = cat === "QUESTION" ? int(1, 3) : 0;
      for (let j = 0; j < reps; j++) replies.push({ id: `${id}_r${j}`, noteId: id, authorName: handle(), body: pick(REPLIES) });
      notes.push({
        id, lng, lat, locality: name, category: cat, body, authorName: handle(),
        upvotes: Math.floor(Math.pow(rand(), 2.2) * 48), replyCount: reps,
        createdAt: new Date(Date.now() - int(0, 75) * 86400000 - int(0, 86400) * 1000).toISOString(),
      });
    }
  }
  await sql.query(
    `INSERT INTO street_notes (id, "clientKey", "authorName", location, locality, category, body, upvotes, "replyCount", "createdAt")
     SELECT v.id, 'demo', v."authorName", ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography, v.locality, v.category::"NoteCategory",
            v.body, v.upvotes, v."replyCount", v."createdAt"
     FROM jsonb_to_recordset($1::jsonb) AS v(id text, "authorName" text, lng float8, lat float8, locality text, category text, body text,
       upvotes int, "replyCount" int, "createdAt" timestamp)`,
    [JSON.stringify(notes)],
  );
  if (replies.length) {
    await sql.query(
      `INSERT INTO street_note_replies (id, "noteId", "authorName", body, "createdAt")
       SELECT v.id, v."noteId", v."authorName", v.body, NOW() - (random() * interval '20 days')
       FROM jsonb_to_recordset($1::jsonb) AS v(id text, "noteId" text, "authorName" text, body text)`,
      [JSON.stringify(replies)],
    );
  }
  console.log(`inserted ${notes.length} demo street notes, ${replies.length} replies`);
}

// ---------- run ----------

async function remove() {
  const [r] = await sql`DELETE FROM tenant_reports WHERE id LIKE 'demo\\_%' RETURNING 1`.then(x => [x.length]);
  const [nt] = await sql`DELETE FROM street_notes WHERE id LIKE 'demo\\_%' RETURNING 1`.then(x => [x.length]);
  console.log(`removed ${r} demo tenant reports, ${nt} demo street notes`);
  const [l] = await sql`DELETE FROM listings WHERE id LIKE 'demo\\_%' RETURNING 1`.then(r => [r.length]);
  const [u] = await sql`DELETE FROM users WHERE id LIKE 'demo\\_%' RETURNING 1`.then(r => [r.length]);
  console.log(`removed ${l} demo listings, ${u} demo owners`);
}

async function insert() {
  for (const o of OWNERS) {
    await sql.query(
      `INSERT INTO users (id, name, email, password, phone, role, "ownerType", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, 'OWNER', $6::"OwnerType", NOW(), NOW())`,
      [o.id, o.name, o.email, SEED_PASSWORD_HASH, o.phone, o.ownerType],
    );
  }

  const listings = [];
  let i = 0;
  for (const loc of LOCALITIES) for (let k = 0; k < COUNT_BY_TIER[loc[1]]; k++) listings.push(makeListing(++i, loc));

  const COLS = 23;
  for (let start = 0; start < listings.length; start += 40) {
    const batch = listings.slice(start, start + 40);
    const params = [];
    const rows = batch.map((l, j) => {
      const b = j * COLS;
      params.push(
        l.id, l.title, l.description, l.rent, l.deposit, l.maintenance, l.propertyType, l.furnishing,
        l.bedrooms, l.bathrooms, l.floor, l.totalFloors, l.area, l.amenities, l.availableFrom, l.address,
        l.lng, l.lat, l.images, l.metro.name, l.metro.distance, l.metro.walk, l.userId,
      );
      const p = n => `$${b + n}`;
      return `(${p(1)}, ${p(2)}, ${p(3)}, ${p(4)}, ${p(5)}, ${p(6)}, ${p(7)}::"PropertyType", ${p(8)}::"FurnishingStatus",
        ${p(9)}, ${p(10)}, ${p(11)}, ${p(12)}, ${p(13)}, ${p(14)}, ${p(15)}::timestamp, ${p(16)},
        ST_SetSRID(ST_MakePoint(${p(17)}, ${p(18)}), 4326)::geography, ${p(19)}, ${p(20)}, ${p(21)}, ${p(22)}, ${p(23)},
        '${batch[j].createdAt}'::timestamp, '${batch[j].createdAt}'::timestamp)`;
    });
    await sql.query(
      `INSERT INTO listings (id, title, description, rent, deposit, maintenance, "propertyType", furnishing,
         bedrooms, bathrooms, floor, "totalFloors", area, amenities, "availableFrom", address,
         location, images, "nearestMetroName", "nearestMetroDistance", "nearestMetroWalkTime", "userId",
         "createdAt", "updatedAt")
       VALUES ${rows.join(",\n")}`,
      params,
    );
  }
  console.log(`inserted ${listings.length} demo listings across ${LOCALITIES.length} localities, ${OWNERS.length} demo owners`);
}

/** Fills nearest-metro columns for any listing that doesn't have them (e.g. the original seed). */
async function backfillMetro() {
  const rows = await sql`SELECT id, ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat FROM listings WHERE "nearestMetroName" IS NULL`;
  for (const r of rows) {
    const m = nearestMetro(r.lng, r.lat);
    await sql`UPDATE listings SET "nearestMetroName" = ${m.name}, "nearestMetroDistance" = ${m.distance}, "nearestMetroWalkTime" = ${m.walk} WHERE id = ${r.id}`;
  }
  console.log(`backfilled metro data for ${rows.length} listings`);
}

await remove();
if (!process.argv.includes("--remove")) {
  await insert();
  await backfillMetro();
  await backfillRules();
  await insertReports();
  await insertNotes();
}
