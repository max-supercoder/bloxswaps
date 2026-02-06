-- CreateEnum
CREATE TYPE "SiteBalanceTransactionReason" AS ENUM ('TRADE', 'AFFILIATE', 'ADMIN', 'BONUS');

-- CreateTable
CREATE TABLE "site_balance_transaction" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "trade_id" TEXT,
    "amount" DECIMAL(65,30) NOT NULL,
    "reason" "SiteBalanceTransactionReason" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_balance_transaction_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "site_balance_transaction" ADD CONSTRAINT "site_balance_transaction_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site_balance_transaction" ADD CONSTRAINT "site_balance_transaction_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "trade"("id") ON DELETE SET NULL ON UPDATE CASCADE;
