/*
  Warnings:

  - A unique constraint covering the columns `[bot_id,item_details_id]` on the table `bot_inventory` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "bot_inventory_bot_id_item_details_id_key" ON "bot_inventory"("bot_id", "item_details_id");
