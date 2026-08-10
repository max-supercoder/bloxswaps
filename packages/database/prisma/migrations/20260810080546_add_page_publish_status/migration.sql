-- AlterTable
ALTER TABLE "page" ADD COLUMN     "published_at" TIMESTAMP(3),
ADD COLUMN     "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT';

-- CreateIndex
CREATE INDEX "page_status_idx" ON "page"("status");

-- Pages that already exist predate the draft/publish flow and their copy is being served right
-- now. Leaving them on the DRAFT default would pull live content off the site the moment this
-- deploys; only pages created from here on start as drafts.
UPDATE "page" SET "status" = 'PUBLISHED', "published_at" = "created_at";
