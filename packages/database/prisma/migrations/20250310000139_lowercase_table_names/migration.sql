/*
  Warnings:

  - You are about to drop the `Bot` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ItemDetails` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Price` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Trade` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "Trade" DROP CONSTRAINT "Trade_userId_fkey";

-- DropForeignKey
ALTER TABLE "bot_cookie" DROP CONSTRAINT "bot_cookie_bot_id_fkey";

-- DropForeignKey
ALTER TABLE "bot_inventory" DROP CONSTRAINT "bot_inventory_bot_id_fkey";

-- DropForeignKey
ALTER TABLE "bot_inventory" DROP CONSTRAINT "bot_inventory_item_details_id_fkey";

-- DropForeignKey
ALTER TABLE "trade_item" DROP CONSTRAINT "trade_item_item_details_id_fkey";

-- DropForeignKey
ALTER TABLE "trade_item" DROP CONSTRAINT "trade_item_price_id_fkey";

-- DropForeignKey
ALTER TABLE "trade_item" DROP CONSTRAINT "trade_item_trade_id_fkey";

-- DropTable
DROP TABLE "Bot";

-- DropTable
DROP TABLE "ItemDetails";

-- DropTable
DROP TABLE "Price";

-- DropTable
DROP TABLE "Trade";

-- CreateTable
CREATE TABLE "trade" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "TradeStatus" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price" (
    "id" SERIAL NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "market_price" DECIMAL(1000,2) NOT NULL,
    "buy_price" DECIMAL(1000,2) NOT NULL,
    "sell_price" DECIMAL(1000,2) NOT NULL,

    CONSTRAINT "price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_details" (
    "id" TEXT NOT NULL,
    "in_game_name" TEXT NOT NULL,
    "display_name" TEXT,
    "rarity" TEXT,
    "category" "ItemCategory" NOT NULL,
    "asset_id" TEXT NOT NULL,
    "total_quantity" INTEGER NOT NULL DEFAULT 0,
    "available_quantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "item_details_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bot" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "place_id" TEXT,
    "access_code" TEXT,
    "port" INTEGER,

    CONSTRAINT "bot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "item_details_in_game_name_key" ON "item_details"("in_game_name");

-- CreateIndex
CREATE UNIQUE INDEX "bot_name_key" ON "bot"("name");

-- AddForeignKey
ALTER TABLE "trade" ADD CONSTRAINT "trade_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_item" ADD CONSTRAINT "trade_item_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "item_details"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_item" ADD CONSTRAINT "trade_item_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "trade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_item" ADD CONSTRAINT "trade_item_price_id_fkey" FOREIGN KEY ("price_id") REFERENCES "price"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_inventory" ADD CONSTRAINT "bot_inventory_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_inventory" ADD CONSTRAINT "bot_inventory_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "item_details"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_cookie" ADD CONSTRAINT "bot_cookie_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
