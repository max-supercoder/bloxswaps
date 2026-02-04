-- CreateTable
CREATE TABLE "stats_snapshot" (
    "id" SERIAL NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total_non_admin_site_balance" DECIMAL(1000,2) NOT NULL,
    "total_inventory_value" DECIMAL(1000,2) NOT NULL,

    CONSTRAINT "stats_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stats_snapshot_created_at_idx" ON "stats_snapshot"("created_at" DESC);
