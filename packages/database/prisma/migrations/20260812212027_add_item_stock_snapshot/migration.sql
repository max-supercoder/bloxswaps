-- CreateTable
CREATE TABLE "item_stock_snapshot" (
    "id" SERIAL NOT NULL,
    "item_details_id" TEXT NOT NULL,
    "price_id" INTEGER NOT NULL,
    "app_available_quantity" INTEGER NOT NULL,
    "user_available_quantity" INTEGER NOT NULL,
    "stock_limit" INTEGER NOT NULL,
    "inventory_quantity" INTEGER NOT NULL,
    "inventory_quantity_online" INTEGER NOT NULL,
    "in_progress_app_quantity" INTEGER NOT NULL,
    "in_progress_user_quantity" INTEGER NOT NULL,
    "captured_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_stock_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "item_stock_snapshot_item_details_id_captured_at_idx" ON "item_stock_snapshot"("item_details_id", "captured_at" DESC);

-- AddForeignKey
ALTER TABLE "item_stock_snapshot" ADD CONSTRAINT "item_stock_snapshot_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "item_details"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_stock_snapshot" ADD CONSTRAINT "item_stock_snapshot_price_id_fkey" FOREIGN KEY ("price_id") REFERENCES "price"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
