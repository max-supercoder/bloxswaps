-- CreateEnum
CREATE TYPE "TradePostItemRole" AS ENUM ('OFFERED', 'REQUESTED');

-- CreateTable
CREATE TABLE "trade_post" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_refreshed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "user_id" TEXT NOT NULL,
    "offered_item_ids" TEXT[],
    "requested_item_ids" TEXT[],

    CONSTRAINT "trade_post_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trade_post_item" (
    "id" SERIAL NOT NULL,
    "trade_post_id" TEXT NOT NULL,
    "item_details_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "trade_role" "TradePostItemRole" NOT NULL,

    CONSTRAINT "trade_post_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "trade_post_deleted_at_last_refreshed_at_idx" ON "trade_post"("deleted_at", "last_refreshed_at" DESC);

-- CreateIndex
CREATE INDEX "trade_post_user_id_deleted_at_last_refreshed_at_idx" ON "trade_post"("user_id", "deleted_at", "last_refreshed_at" DESC);

-- CreateIndex 
CREATE INDEX "trade_post_offered_item_ids_idx" ON "trade_post" USING GIN ("offered_item_ids") WHERE "deleted_at" IS NULL;

-- CreateIndex
CREATE INDEX "trade_post_requested_item_ids_idx" ON "trade_post" USING GIN ("requested_item_ids") WHERE "deleted_at" IS NULL;

-- CreateIndex
CREATE UNIQUE INDEX "trade_post_item_trade_post_id_item_details_id_trade_role_key" ON "trade_post_item"("trade_post_id", "item_details_id", "trade_role");

-- AddForeignKey
ALTER TABLE "trade_post" ADD CONSTRAINT "trade_post_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_post_item" ADD CONSTRAINT "trade_post_item_trade_post_id_fkey" FOREIGN KEY ("trade_post_id") REFERENCES "trade_post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_post_item" ADD CONSTRAINT "trade_post_item_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "item_details"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
