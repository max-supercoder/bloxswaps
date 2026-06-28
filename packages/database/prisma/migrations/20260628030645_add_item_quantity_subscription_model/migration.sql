-- CreateEnum
CREATE TYPE "ItemQuantitySubscriptionType" AS ENUM ('BACK_IN_STOCK', 'BELOW_STOCK_LIMIT');

-- CreateTable
CREATE TABLE "item_quantity_subscription" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" TEXT NOT NULL,
    "item_details_id" TEXT NOT NULL,
    "type" "ItemQuantitySubscriptionType" NOT NULL,

    CONSTRAINT "item_quantity_subscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "item_quantity_subscription_item_details_id_type_idx" ON "item_quantity_subscription"("item_details_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "item_quantity_subscription_user_id_item_details_id_type_key" ON "item_quantity_subscription"("user_id", "item_details_id", "type");

-- AddForeignKey
ALTER TABLE "item_quantity_subscription" ADD CONSTRAINT "item_quantity_subscription_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_quantity_subscription" ADD CONSTRAINT "item_quantity_subscription_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "item_details"("id") ON DELETE CASCADE ON UPDATE CASCADE;
