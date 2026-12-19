-- Phase 3 Migration:
-- 1. Deduplicate saved_outfits (keeping oldest row per userId + outfitId) and enforce uniqueness
-- 2. Backfill wardrobe_items.status = 'ARCHIVED' where isArchived = true, then drop isArchived

BEGIN;

-- Step 1: Remove duplicate SavedOutfit rows, keeping the oldest record per (userId, outfitId)
DELETE FROM "saved_outfits"
WHERE "id" IN (
  SELECT "id"
  FROM (
    SELECT
      "id",
      ROW_NUMBER() OVER (
        PARTITION BY "userId", "outfitId"
        ORDER BY "createdAt" ASC, "id" ASC
      ) AS rn
    FROM "saved_outfits"
  ) ranked
  WHERE ranked.rn > 1
);

-- Step 2: Replace non-unique index with unique constraint on (userId, outfitId)
DROP INDEX IF EXISTS "saved_outfits_userId_outfitId_idx";
CREATE UNIQUE INDEX "saved_outfits_userId_outfitId_key" ON "saved_outfits"("userId", "outfitId");

-- Step 3: Backfill status = 'ARCHIVED' for any legacy archived rows before dropping isArchived
UPDATE "wardrobe_items"
SET "status" = 'ARCHIVED'
WHERE "isArchived" = true AND "status" <> 'ARCHIVED';

-- Step 4: Drop legacy isArchived index and column (status is now the single source of truth)
DROP INDEX IF EXISTS "wardrobe_items_userId_isArchived_idx";
ALTER TABLE "wardrobe_items" DROP COLUMN "isArchived";

COMMIT;
