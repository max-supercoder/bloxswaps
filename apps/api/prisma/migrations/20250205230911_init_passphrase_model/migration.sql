-- CreateTable
CREATE TABLE "passphrase" (
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "passphrase" TEXT NOT NULL,

    CONSTRAINT "passphrase_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "passphrase_user_id_key" ON "passphrase"("user_id");

-- AddForeignKey
ALTER TABLE "passphrase" ADD CONSTRAINT "passphrase_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
