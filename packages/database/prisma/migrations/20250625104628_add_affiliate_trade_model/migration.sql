-- CreateTable
CREATE TABLE "affiliate_trade" (
    "id" SERIAL NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "affiliate_code_id" INTEGER NOT NULL,
    "trade_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "trade_give_value" DECIMAL(1000,2) NOT NULL DEFAULT 0,
    "unclaimed_profit" DECIMAL(1000,2) NOT NULL DEFAULT 0,
    "claimed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "affiliate_trade_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "affiliate_trade_trade_id_key" ON "affiliate_trade"("trade_id");

-- AddForeignKey
ALTER TABLE "affiliate_trade" ADD CONSTRAINT "affiliate_trade_affiliate_code_id_fkey" FOREIGN KEY ("affiliate_code_id") REFERENCES "affiliate_code"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_trade" ADD CONSTRAINT "affiliate_trade_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "trade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_trade" ADD CONSTRAINT "affiliate_trade_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
