-- CreateTable
CREATE TABLE "giveaway_task_completion" (
    "id" SERIAL NOT NULL,
    "giveaway_task_id" INTEGER NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "giveaway_task_completion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "giveaway_task_completion_user_id_idx" ON "giveaway_task_completion"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "giveaway_task_completion_giveaway_task_id_user_id_key" ON "giveaway_task_completion"("giveaway_task_id", "user_id");

-- CreateIndex
CREATE INDEX "giveaway_ends_at_idx" ON "giveaway"("ends_at");

-- CreateIndex
CREATE INDEX "giveaway_task_giveaway_id_idx" ON "giveaway_task"("giveaway_id");

-- CreateIndex
CREATE INDEX "giveaway_winner_user_id_idx" ON "giveaway_winner"("user_id");

-- AddForeignKey
ALTER TABLE "giveaway_task_completion" ADD CONSTRAINT "giveaway_task_completion_giveaway_task_id_fkey" FOREIGN KEY ("giveaway_task_id") REFERENCES "giveaway_task"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "giveaway_task_completion" ADD CONSTRAINT "giveaway_task_completion_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
