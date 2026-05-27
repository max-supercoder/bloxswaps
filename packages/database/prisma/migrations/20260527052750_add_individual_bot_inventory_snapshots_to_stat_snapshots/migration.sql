-- CreateTable
CREATE TABLE "bot_inventory_snapshot" (
    "id" SERIAL NOT NULL,
    "stat_snapshot_id" INTEGER NOT NULL,
    "bot_id" TEXT NOT NULL,
    "inventory_value" DECIMAL(1000,2) NOT NULL,

    CONSTRAINT "bot_inventory_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bot_inventory_snapshot_bot_id_idx" ON "bot_inventory_snapshot"("bot_id");

-- CreateIndex
CREATE UNIQUE INDEX "bot_inventory_snapshot_stat_snapshot_id_bot_id_key" ON "bot_inventory_snapshot"("stat_snapshot_id", "bot_id");

-- AddForeignKey
ALTER TABLE "bot_inventory_snapshot" ADD CONSTRAINT "bot_inventory_snapshot_stat_snapshot_id_fkey" FOREIGN KEY ("stat_snapshot_id") REFERENCES "stat_snapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_inventory_snapshot" ADD CONSTRAINT "bot_inventory_snapshot_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
