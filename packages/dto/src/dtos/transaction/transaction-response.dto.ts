import type { SiteBalanceTransaction } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";

export class TransactionResponseDto implements Partial<SiteBalanceTransaction> {
  @Expose()
  id: SiteBalanceTransaction["id"];

  @Expose()
  tradeId: SiteBalanceTransaction["tradeId"];

  @Expose()
  botTradeId: SiteBalanceTransaction["botTradeId"];

  @Expose()
  createdAt: SiteBalanceTransaction["createdAt"];

  @Expose()
  @DecimalTransform()
  amount: SiteBalanceTransaction["amount"];

  @Expose()
  @DecimalTransform()
  startingSiteBalance: SiteBalanceTransaction["startingSiteBalance"];

  @Expose()
  @DecimalTransform()
  endingSiteBalance: SiteBalanceTransaction["endingSiteBalance"];

  @Expose()
  reason: SiteBalanceTransaction["reason"];
}
