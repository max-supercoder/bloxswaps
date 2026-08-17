-- The byline becomes ordered: `position` 0 is the lead author. The explicit join table is created
-- and backfilled BEFORE `_PostAuthors` is dropped — Prisma's generated order drops it first, which
-- would discard every byline.

-- CreateTable
CREATE TABLE "post_author" (
    "post_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "post_author_pkey" PRIMARY KEY ("post_id","author_id")
);

-- CreateIndex
CREATE INDEX "post_author_post_id_position_idx" ON "post_author"("post_id", "position");

-- AddForeignKey
ALTER TABLE "post_author" ADD CONSTRAINT "post_author_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_author" ADD CONSTRAINT "post_author_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "author"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill. The implicit relation had no order, so bylines were rendered alphabetically; seeding
-- `position` from that same ordering means no post's visible byline changes on deploy.
INSERT INTO "post_author" ("post_id", "author_id", "position")
SELECT j."B",
       j."A",
       ROW_NUMBER() OVER (PARTITION BY j."B" ORDER BY a."name") - 1
FROM "_PostAuthors" j
JOIN "author" a ON a."id" = j."A";

-- DropForeignKey
ALTER TABLE "_PostAuthors" DROP CONSTRAINT "_PostAuthors_A_fkey";

-- DropForeignKey
ALTER TABLE "_PostAuthors" DROP CONSTRAINT "_PostAuthors_B_fkey";

-- DropTable
DROP TABLE "_PostAuthors";
