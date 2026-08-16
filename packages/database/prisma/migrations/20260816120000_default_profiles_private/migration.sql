-- AlterTable
ALTER TABLE "user" ALTER COLUMN "public_profile" SET DEFAULT false;

-- Retroactively make every existing profile private. Scoped to the public rows
-- so already-private users aren't rewritten.
UPDATE "user" SET "public_profile" = false WHERE "public_profile";
