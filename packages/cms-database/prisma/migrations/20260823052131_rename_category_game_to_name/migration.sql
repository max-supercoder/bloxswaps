-- Written by hand: Prisma generates a DROP + ADD for a renamed field, which would discard every
-- category's name. A rename keeps the data.
ALTER TABLE "category" RENAME COLUMN "game" TO "name";
