-- Retroactively makes every existing profile private.
-- This rewrites nearly the whole table: the column's previous default was true, so the WHERE clause
-- only skips the few users who had already opted out.
-- Split from the SET DEFAULT migration so no ACCESS EXCLUSIVE lock is held while it runs — on its own
-- this takes ROW EXCLUSIVE, which blocks neither readers nor FK-checked inserts into "user"'s children.
UPDATE "user" SET "public_profile" = false WHERE "public_profile";
