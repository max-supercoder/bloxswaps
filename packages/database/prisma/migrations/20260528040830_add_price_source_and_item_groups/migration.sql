-- CreateEnum
CREATE TYPE "PriceSource" AS ENUM ('BLOXSWAPS', 'MM2VALUES_WAYBACK', 'ROSKINS_SCRAPE');

-- CreateEnum
CREATE TYPE "ItemGroupType" AS ENUM ('SET', 'CHROMA', 'COLOR_VARIANT', 'YEARLY_VARIANT', 'CUSTOM');

-- AlterTable
ALTER TABLE "price" ADD COLUMN     "source" "PriceSource" NOT NULL DEFAULT 'BLOXSWAPS';

-- CreateTable
CREATE TABLE "item_group" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "ItemGroupType" NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "item_group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_group_member" (
    "id" TEXT NOT NULL,
    "item_details_id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,

    CONSTRAINT "item_group_member_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "item_group_name_key" ON "item_group"("name");

-- CreateIndex
CREATE INDEX "item_group_member_item_details_id_idx" ON "item_group_member"("item_details_id");

-- CreateIndex
CREATE INDEX "item_group_member_group_id_idx" ON "item_group_member"("group_id");

-- CreateIndex
CREATE UNIQUE INDEX "item_group_member_item_details_id_group_id_key" ON "item_group_member"("item_details_id", "group_id");

-- AddForeignKey
ALTER TABLE "item_group_member" ADD CONSTRAINT "item_group_member_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "item_details"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_group_member" ADD CONSTRAINT "item_group_member_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "item_group"("id") ON DELETE CASCADE ON UPDATE CASCADE;
