-- AlterTable
ALTER TABLE "affiliate_code" ADD COLUMN     "unclaimed_profit" DECIMAL(1000,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "affiliate_trade" (
    "id" SERIAL NOT NULL,
    "affiliate_code_id" INTEGER NOT NULL,
    "trade_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "trade_give_value" DECIMAL(1000,2) NOT NULL DEFAULT 0,
    "unclaimed_profit" DECIMAL(1000,2) NOT NULL DEFAULT 0,
    "claimed" BOOLEAN NOT NULL,

    CONSTRAINT "affiliate_trade_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "affiliate_trade" ADD CONSTRAINT "affiliate_trade_affiliate_code_id_fkey" FOREIGN KEY ("affiliate_code_id") REFERENCES "affiliate_code"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_trade" ADD CONSTRAINT "affiliate_trade_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "trade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_trade" ADD CONSTRAINT "affiliate_trade_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
