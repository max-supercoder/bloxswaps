-- AlterTable
ALTER TABLE "site_balance_transaction" ADD COLUMN     "bot_trade_id" INTEGER;

-- AddForeignKey
ALTER TABLE "site_balance_transaction" ADD CONSTRAINT "site_balance_transaction_bot_trade_id_fkey" FOREIGN KEY ("bot_trade_id") REFERENCES "bot_trade"("id") ON DELETE SET NULL ON UPDATE CASCADE;
