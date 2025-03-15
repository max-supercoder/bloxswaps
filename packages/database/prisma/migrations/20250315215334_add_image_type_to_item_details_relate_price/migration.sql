/*
  Warnings:

  - Added the required column `image` to the `item_details` table without a default value. This is not possible if the table is not empty.
  - Added the required column `type` to the `item_details` table without a default value. This is not possible if the table is not empty.
  - Added the required column `item_details_id` to the `price` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "item_details" ADD COLUMN     "image" TEXT NOT NULL,
ADD COLUMN     "type" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "price" ADD COLUMN     "item_details_id" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "price" ADD CONSTRAINT "price_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "item_details"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
