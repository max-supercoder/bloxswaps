-- CreateTable
CREATE TABLE "passphrase" (
    "username" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "passphrase" TEXT NOT NULL,

    CONSTRAINT "passphrase_pkey" PRIMARY KEY ("username")
);

-- CreateIndex
CREATE UNIQUE INDEX "passphrase_username_key" ON "passphrase"("username");
