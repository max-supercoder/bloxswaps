-- CreateEnum
CREATE TYPE "TradeStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TradeRole" AS ENUM ('GIVE', 'RECEIVE');

-- CreateEnum
CREATE TYPE "ItemCategory" AS ENUM ('WEAPON', 'PET');

-- CreateTable
CREATE TABLE "Trade" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "TradeStatus" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Trade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trade_item" (
    "id" SERIAL NOT NULL,
    "trade_role" "TradeRole" NOT NULL,
    "item_details_id" TEXT NOT NULL,
    "trade_id" INTEGER NOT NULL,
    "price_id" INTEGER NOT NULL,

    CONSTRAINT "trade_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Price" (
    "id" SERIAL NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "market_price" DECIMAL(1000,2) NOT NULL,
    "buy_price" DECIMAL(1000,2) NOT NULL,
    "sell_price" DECIMAL(1000,2) NOT NULL,

    CONSTRAINT "Price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemDetails" (
    "id" TEXT NOT NULL,
    "in_game_name" TEXT NOT NULL,
    "display_name" TEXT,
    "rarity" TEXT,
    "category" "ItemCategory" NOT NULL,
    "asset_id" TEXT NOT NULL,
    "total_quantity" INTEGER NOT NULL DEFAULT 0,
    "available_quantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ItemDetails_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bot_inventory" (
    "id" SERIAL NOT NULL,
    "bot_id" TEXT NOT NULL,
    "item_details_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "bot_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bot" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "place_id" TEXT,
    "access_code" TEXT,
    "port" INTEGER,

    CONSTRAINT "Bot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bot_cookie" (
    "id" TEXT NOT NULL,
    "cookie" TEXT NOT NULL,
    "bot_id" TEXT NOT NULL,

    CONSTRAINT "bot_cookie_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ItemDetails_in_game_name_key" ON "ItemDetails"("in_game_name");

-- CreateIndex
CREATE UNIQUE INDEX "Bot_name_key" ON "Bot"("name");

-- AddForeignKey
ALTER TABLE "Trade" ADD CONSTRAINT "Trade_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_item" ADD CONSTRAINT "trade_item_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "ItemDetails"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_item" ADD CONSTRAINT "trade_item_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "Trade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_item" ADD CONSTRAINT "trade_item_price_id_fkey" FOREIGN KEY ("price_id") REFERENCES "Price"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_inventory" ADD CONSTRAINT "bot_inventory_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "Bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_inventory" ADD CONSTRAINT "bot_inventory_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "ItemDetails"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_cookie" ADD CONSTRAINT "bot_cookie_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "Bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
