/*
  Warnings:

  - A unique constraint covering the columns `[in_game_name,type]` on the table `item_details` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "item_details_in_game_name_key";

-- CreateIndex
CREATE UNIQUE INDEX "item_details_in_game_name_type_key" ON "item_details"("in_game_name", "type");
