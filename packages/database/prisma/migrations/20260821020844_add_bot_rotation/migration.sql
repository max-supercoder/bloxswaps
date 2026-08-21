-- CreateEnum
CREATE TYPE "BotCycleState" AS ENUM ('IDLE', 'WARMING', 'ACTIVE', 'DRAINING', 'HANDING_OVER', 'RETIRING');

-- CreateEnum
CREATE TYPE "HostSlotState" AS ENUM ('PREPARING', 'READY', 'IN_USE', 'RECYCLING');

-- CreateEnum
CREATE TYPE "HandoverOutcome" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "bot" ADD COLUMN     "cycle_state" "BotCycleState" NOT NULL DEFAULT 'IDLE',
ADD COLUMN     "rotation_position" INTEGER,
ADD COLUMN     "shift_order" INTEGER;

-- CreateTable
CREATE TABLE "bot_identity" (
    "bot_id" TEXT NOT NULL,
    "android_id" TEXT NOT NULL,
    "phone_brand" TEXT NOT NULL,
    "phone_model" TEXT NOT NULL,
    "phone_miit" TEXT NOT NULL,
    "phone_imei" TEXT NOT NULL,
    "proxy_provider" TEXT NOT NULL,
    "proxy_peer_id" TEXT NOT NULL,
    "exit_ip" TEXT,
    "wireguard_config" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bot_identity_pkey" PRIMARY KEY ("bot_id")
);

-- CreateTable
CREATE TABLE "delta_key" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "bot_id" TEXT,
    "bound_at" TIMESTAMP(3),
    "disabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "delta_key_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "host_slot" (
    "id" SERIAL NOT NULL,
    "host" TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    "state" "HostSlotState" NOT NULL DEFAULT 'PREPARING',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "host_slot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bot_shift" (
    "id" SERIAL NOT NULL,
    "bot_id" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "host_slot_id" INTEGER,
    "started_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "bot_shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bot_handover" (
    "id" SERIAL NOT NULL,
    "from_bot_id" TEXT NOT NULL,
    "to_bot_id" TEXT NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "outcome" "HandoverOutcome" NOT NULL DEFAULT 'PENDING',
    "items_expected" INTEGER NOT NULL,
    "items_moved" INTEGER NOT NULL DEFAULT 0,
    "failure_detail" TEXT,

    CONSTRAINT "bot_handover_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bot_identity_android_id_key" ON "bot_identity"("android_id");

-- CreateIndex
CREATE UNIQUE INDEX "bot_identity_phone_imei_key" ON "bot_identity"("phone_imei");

-- CreateIndex
CREATE UNIQUE INDEX "bot_identity_proxy_provider_proxy_peer_id_key" ON "bot_identity"("proxy_provider", "proxy_peer_id");

-- CreateIndex
CREATE UNIQUE INDEX "delta_key_key_key" ON "delta_key"("key");

-- CreateIndex
CREATE UNIQUE INDEX "delta_key_bot_id_key" ON "delta_key"("bot_id");

-- CreateIndex
CREATE INDEX "delta_key_disabled_bound_at_idx" ON "delta_key"("disabled", "bound_at");

-- CreateIndex
CREATE INDEX "host_slot_state_idx" ON "host_slot"("state");

-- CreateIndex
CREATE UNIQUE INDEX "host_slot_host_index_key" ON "host_slot"("host", "index");

-- CreateIndex
CREATE INDEX "bot_shift_bot_id_starts_at_idx" ON "bot_shift"("bot_id", "starts_at");

-- CreateIndex
CREATE INDEX "bot_shift_starts_at_idx" ON "bot_shift"("starts_at");

-- CreateIndex
CREATE INDEX "bot_shift_host_slot_id_idx" ON "bot_shift"("host_slot_id");

-- CreateIndex
CREATE INDEX "bot_handover_from_bot_id_idx" ON "bot_handover"("from_bot_id");

-- CreateIndex
CREATE INDEX "bot_handover_to_bot_id_idx" ON "bot_handover"("to_bot_id");

-- CreateIndex
CREATE INDEX "bot_handover_started_at_idx" ON "bot_handover"("started_at" DESC);

-- CreateIndex
CREATE INDEX "bot_cycle_state_idx" ON "bot"("cycle_state");

-- CreateIndex
CREATE UNIQUE INDEX "bot_rotation_position_shift_order_key" ON "bot"("rotation_position", "shift_order");

-- AddForeignKey
ALTER TABLE "bot_identity" ADD CONSTRAINT "bot_identity_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delta_key" ADD CONSTRAINT "delta_key_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_shift" ADD CONSTRAINT "bot_shift_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_shift" ADD CONSTRAINT "bot_shift_host_slot_id_fkey" FOREIGN KEY ("host_slot_id") REFERENCES "host_slot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_handover" ADD CONSTRAINT "bot_handover_from_bot_id_fkey" FOREIGN KEY ("from_bot_id") REFERENCES "bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_handover" ADD CONSTRAINT "bot_handover_to_bot_id_fkey" FOREIGN KEY ("to_bot_id") REFERENCES "bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

