-- A post's byline becomes one-or-more writers. The join table is created and backfilled from
-- `post.author_id` BEFORE that column is dropped — Prisma's generated order drops it first, which
-- would discard every existing byline.

-- CreateTable
CREATE TABLE "_PostAuthors" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_PostAuthors_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_PostAuthors_B_index" ON "_PostAuthors"("B");

-- AddForeignKey
ALTER TABLE "_PostAuthors" ADD CONSTRAINT "_PostAuthors_A_fkey" FOREIGN KEY ("A") REFERENCES "author"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PostAuthors" ADD CONSTRAINT "_PostAuthors_B_fkey" FOREIGN KEY ("B") REFERENCES "post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: every existing post keeps the author it already had. "A" is author, "B" is post.
INSERT INTO "_PostAuthors" ("A", "B")
SELECT "author_id", "id" FROM "post"
ON CONFLICT DO NOTHING;

-- DropForeignKey
ALTER TABLE "post" DROP CONSTRAINT "post_author_id_fkey";

-- DropIndex
DROP INDEX "post_author_id_status_idx";

-- AlterTable
ALTER TABLE "post" DROP COLUMN "author_id";
