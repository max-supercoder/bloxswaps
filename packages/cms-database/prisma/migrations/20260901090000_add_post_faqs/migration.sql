-- AlterTable
ALTER TABLE "faq" ALTER COLUMN "page_id" DROP NOT NULL,
ADD COLUMN     "post_id" TEXT;

-- AlterTable
ALTER TABLE "page_translation" ADD COLUMN     "faq_heading" TEXT;

-- AlterTable
ALTER TABLE "post_translation" ADD COLUMN     "faq_heading" TEXT;

-- CreateIndex
CREATE INDEX "faq_post_id_order_idx" ON "faq"("post_id", "order");

-- AddForeignKey
ALTER TABLE "faq" ADD CONSTRAINT "faq_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A FAQ belongs to a page or to a post, never to both and never to neither. Prisma cannot model
-- that, so it is enforced here: without it a row with both owners renders twice and a row with
-- none renders nowhere while still counting towards a page's ordering.
ALTER TABLE "faq" ADD CONSTRAINT "faq_one_owner" CHECK (num_nonnulls("page_id", "post_id") = 1);
