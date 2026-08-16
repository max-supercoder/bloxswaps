-- Metadata-only, so the ACCESS EXCLUSIVE lock it takes is released immediately.
-- Existing rows are flipped separately by scripts/backfills/privateProfiles.ts: Prisma runs a
-- migration file in one transaction, so doing the ~1.5M row rewrite here would hold this lock for
-- the whole run and stall every read and write of "user".
-- Fail fast rather than queue the site behind a stray idle-in-transaction session.
SET LOCAL lock_timeout = '3s';

ALTER TABLE "user" ALTER COLUMN "public_profile" SET DEFAULT false;
