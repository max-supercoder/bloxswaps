-- CreateEnum
CREATE TYPE "GiveawayTaskType" AS ENUM ('YOUTUBE_LIKE', 'YOUTUBE_SUBSCRIBE', 'YOUTUBE_COMMENT', 'YOUTUBE_SECRET', 'INSTAGRAM_FOLLOW', 'INSTAGRAM_LIKE', 'TIKTOK_FOLLOW', 'TIKTOK_LIKE', 'X_LIKE', 'X_FOLLOW', 'X_REPOST', 'DISCORD_JOIN_SERVER', 'EMAIL_SIGNUP', 'SURVEY');

-- CreateTable
CREATE TABLE "giveaway" (
    "id" SERIAL NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "winner_count" INTEGER NOT NULL DEFAULT 1,
    "language_code" TEXT NOT NULL,

    CONSTRAINT "giveaway_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "giveaway_item" (
    "id" SERIAL NOT NULL,
    "giveaway_id" INTEGER NOT NULL,
    "item_details_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "giveaway_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "giveaway_winner" (
    "id" SERIAL NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" TEXT NOT NULL,
    "giveaway_id" INTEGER NOT NULL,

    CONSTRAINT "giveaway_winner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "giveaway_task" (
    "id" SERIAL NOT NULL,
    "type" "GiveawayTaskType" NOT NULL,
    "url" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "entries" INTEGER NOT NULL,
    "giveaway_id" INTEGER NOT NULL,

    CONSTRAINT "giveaway_task_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "giveaway_item_giveaway_id_item_details_id_key" ON "giveaway_item"("giveaway_id", "item_details_id");

-- CreateIndex
CREATE UNIQUE INDEX "giveaway_winner_giveaway_id_user_id_key" ON "giveaway_winner"("giveaway_id", "user_id");

-- AddForeignKey
ALTER TABLE "giveaway_item" ADD CONSTRAINT "giveaway_item_giveaway_id_fkey" FOREIGN KEY ("giveaway_id") REFERENCES "giveaway"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "giveaway_item" ADD CONSTRAINT "giveaway_item_item_details_id_fkey" FOREIGN KEY ("item_details_id") REFERENCES "item_details"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "giveaway_winner" ADD CONSTRAINT "giveaway_winner_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "giveaway_winner" ADD CONSTRAINT "giveaway_winner_giveaway_id_fkey" FOREIGN KEY ("giveaway_id") REFERENCES "giveaway"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "giveaway_task" ADD CONSTRAINT "giveaway_task_giveaway_id_fkey" FOREIGN KEY ("giveaway_id") REFERENCES "giveaway"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
