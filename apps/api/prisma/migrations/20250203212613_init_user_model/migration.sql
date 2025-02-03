-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "roblox_user_id" INTEGER NOT NULL,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_roblox_user_id_key" ON "user"("roblox_user_id");
