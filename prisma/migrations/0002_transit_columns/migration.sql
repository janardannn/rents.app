-- These columns were first added to the live database by hand. IF NOT EXISTS
-- keeps this migration a no-op there while making fresh databases match.
ALTER TABLE "listings"
  ADD COLUMN IF NOT EXISTS "nearestMetroName" TEXT,
  ADD COLUMN IF NOT EXISTS "nearestMetroDistance" INTEGER,
  ADD COLUMN IF NOT EXISTS "nearestMetroWalkTime" INTEGER,
  ADD COLUMN IF NOT EXISTS "nearestBusName" TEXT,
  ADD COLUMN IF NOT EXISTS "nearestBusDistance" INTEGER,
  ADD COLUMN IF NOT EXISTS "nearestBusWalkTime" INTEGER;
