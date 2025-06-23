-- AlterTable
ALTER TABLE "user" ADD COLUMN     "applied_affiliate_code_id" INTEGER;

-- CreateTable
CREATE TABLE "affiliate_code" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "owner_user_id" TEXT NOT NULL,

    CONSTRAINT "affiliate_code_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "affiliate_code_code_key" ON "affiliate_code"("code");

-- CreateIndex
CREATE UNIQUE INDEX "affiliate_code_owner_user_id_key" ON "affiliate_code"("owner_user_id");

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_applied_affiliate_code_id_fkey" FOREIGN KEY ("applied_affiliate_code_id") REFERENCES "affiliate_code"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_code" ADD CONSTRAINT "affiliate_code_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
