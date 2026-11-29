-- CreateEnum
CREATE TYPE "DepositOutcome" AS ENUM ('FULL', 'PARTIAL', 'NONE', 'NOT_YET');

-- CreateEnum
CREATE TYPE "NoteCategory" AS ENUM ('WATER', 'POWER', 'FLOOD', 'SAFETY', 'NOISE', 'FOOD', 'GREEN', 'TRANSIT', 'TIP', 'QUESTION');

-- CreateEnum
CREATE TYPE "FlagKind" AS ENUM ('RENTED', 'FAKE', 'BROKER');

-- AlterTable
ALTER TABLE "listings" ADD COLUMN     "allows" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "pgGender" TEXT,
ADD COLUMN     "powerBackup" TEXT,
ADD COLUMN     "waterSource" TEXT;

-- CreateTable
CREATE TABLE "tenant_reports" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "clientKey" TEXT,
    "location" geography(Point, 4326) NOT NULL,
    "locality" TEXT NOT NULL,
    "propertyType" "PropertyType" NOT NULL,
    "bedrooms" INTEGER,
    "rent" INTEGER NOT NULL,
    "deposit" INTEGER,
    "maintenance" INTEGER,
    "movedInYear" INTEGER,
    "lastHikePct" INTEGER,
    "depositOutcome" "DepositOutcome",
    "depositDeducted" INTEGER,
    "landlordRating" INTEGER,
    "waterRating" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "street_notes" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "clientKey" TEXT,
    "authorName" TEXT NOT NULL,
    "location" geography(Point, 4326) NOT NULL,
    "locality" TEXT,
    "category" "NoteCategory" NOT NULL,
    "body" TEXT NOT NULL,
    "upvotes" INTEGER NOT NULL DEFAULT 0,
    "replyCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "street_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "street_note_votes" (
    "noteId" TEXT NOT NULL,
    "voterKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "street_note_votes_pkey" PRIMARY KEY ("noteId","voterKey")
);

-- CreateTable
CREATE TABLE "street_note_replies" (
    "id" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "userId" TEXT,
    "authorName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "street_note_replies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "boards" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "listingIds" TEXT[],
    "anchors" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "boards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "board_votes" (
    "id" TEXT NOT NULL,
    "boardId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "voter" TEXT NOT NULL,
    "vote" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "board_votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_flags" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "kind" "FlagKind" NOT NULL,
    "reporterKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "listing_flags_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tenant_reports_location_idx" ON "tenant_reports" USING GIST ("location");

-- CreateIndex
CREATE INDEX "street_notes_location_idx" ON "street_notes" USING GIST ("location");

-- CreateIndex
CREATE INDEX "street_note_replies_noteId_idx" ON "street_note_replies"("noteId");

-- CreateIndex
CREATE UNIQUE INDEX "boards_code_key" ON "boards"("code");

-- CreateIndex
CREATE UNIQUE INDEX "board_votes_boardId_listingId_voter_key" ON "board_votes"("boardId", "listingId", "voter");

-- CreateIndex
CREATE UNIQUE INDEX "listing_flags_listingId_kind_reporterKey_key" ON "listing_flags"("listingId", "kind", "reporterKey");

-- AddForeignKey
ALTER TABLE "tenant_reports" ADD CONSTRAINT "tenant_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "street_notes" ADD CONSTRAINT "street_notes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "street_note_votes" ADD CONSTRAINT "street_note_votes_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "street_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "street_note_replies" ADD CONSTRAINT "street_note_replies_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "street_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "street_note_replies" ADD CONSTRAINT "street_note_replies_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "board_votes" ADD CONSTRAINT "board_votes_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_flags" ADD CONSTRAINT "listing_flags_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

