-- Metadata-only, so the ACCESS EXCLUSIVE lock it takes is released immediately. The backfill of
-- existing rows is a separate migration on purpose: Prisma runs one file in one transaction, so
-- pairing them here would hold this lock for the whole row rewrite.
-- Fail fast rather than queue every read and write of "user" behind a stray idle-in-transaction session.
SET LOCAL lock_timeout = '3s';

ALTER TABLE "user" ALTER COLUMN "public_profile" SET DEFAULT false;
