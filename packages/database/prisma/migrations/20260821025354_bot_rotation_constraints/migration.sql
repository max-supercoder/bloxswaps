-- DropIndex
DROP INDEX "bot_cycle_state_idx";

-- DropIndex
DROP INDEX "bot_rotation_position_shift_order_key";

-- DropIndex
DROP INDEX "bot_shift_bot_id_starts_at_idx";

-- AlterTable
ALTER TABLE "delta_key" ADD COLUMN     "bound_android_id" TEXT;

-- CreateTable
CREATE TABLE "bot_transfer" (
    "id" SERIAL NOT NULL,
    "handover_id" INTEGER NOT NULL,
    "execution_order" INTEGER NOT NULL,
    "status" "BotTradeStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "cancel_reason" "TradeCancelReason",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "bot_transfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bot_transfer_item" (
    "id" SERIAL NOT NULL,
    "transfer_id" INTEGER NOT NULL,
    "item_details_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "bot_transfer_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bot_transfer_status_idx" ON "bot_transfer"("status");

-- CreateIndex
CREATE UNIQUE INDEX "bot_transfer_handover_id_execution_order_key" ON "bot_transfer"("handover_id", "execution_order");

-- CreateIndex
CREATE INDEX "bot_transfer_item_item_details_id_idx" ON "bot_transfer_item"("item_details_id");

-- CreateIndex
CREATE UNIQUE INDEX "bot_transfer_item_transfer_id_item_details_id_key" ON "bot_transfer_item"("transfer_id", "item_details_id");

-- CreateIndex
CREATE INDEX "bot_handover_outcome_idx" ON "bot_handover"("outcome");

-- CreateIndex
CREATE UNIQUE INDEX "bot_shift_bot_id_starts_at_key" ON "bot_shift"("bot_id", "starts_at");

-- AddForeignKey
ALTER TABLE "bot_transfer" ADD CONSTRAINT "bot_transfer_handover_id_fkey" FOREIGN KEY ("handover_id") REFERENCES "bot_handover"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_transfer_item" ADD CONSTRAINT "bot_transfer_item_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "bot_transfer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_transfer_item" ADD CONSTRAINT "bot_transfer_item_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "item_details"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Invariants Prisma's schema language cannot express. Each one is a rule the rotation depends on
-- that was otherwise left to the scheduler to get right every time.

-- A host slot can carry one unfinished shift. Without this, two scheduler passes both read a READY
-- slot and both claim it, and two accounts are provisioned onto one MuMu index.
CREATE UNIQUE INDEX "bot_shift_one_open_per_slot"
  ON "bot_shift" ("host_slot_id")
  WHERE "ended_at" IS NULL AND "host_slot_id" IS NOT NULL;

-- One account serves a position at a time. The outgoing bot is DRAINING or HANDING_OVER during a
-- changeover, not ACTIVE, so this does not need to allow the overlap.
CREATE UNIQUE INDEX "bot_one_active_per_position"
  ON "bot" ("rotation_position")
  WHERE "cycle_state" = 'ACTIVE' AND "rotation_position" IS NOT NULL;

-- Replaces a plain unique on the pair: Postgres treats NULLs as distinct, so a half-configured bot
-- could repeat a position without limit.
CREATE UNIQUE INDEX "bot_rotation_position_shift_order_key"
  ON "bot" ("rotation_position", "shift_order")
  WHERE "rotation_position" IS NOT NULL AND "shift_order" IS NOT NULL;

ALTER TABLE "bot"
  ADD CONSTRAINT "bot_rotation_position_range" CHECK ("rotation_position" IS NULL OR "rotation_position" >= 0),
  ADD CONSTRAINT "bot_shift_order_range" CHECK ("shift_order" IS NULL OR ("shift_order" >= 0 AND "shift_order" < 24));

-- A handover to itself moves nothing and would strand the position.
ALTER TABLE "bot_handover"
  ADD CONSTRAINT "bot_handover_distinct_bots" CHECK ("from_bot_id" <> "to_bot_id");

ALTER TABLE "bot_shift"
  ADD CONSTRAINT "bot_shift_ends_after_starts" CHECK ("ends_at" > "starts_at");
