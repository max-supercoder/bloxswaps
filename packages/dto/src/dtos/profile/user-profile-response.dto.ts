import type { TradeStatus, User } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import type { Decimal } from "decimal.js";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";
import { InventoryItemDetailsResponseDto } from "../inventory/inventory-item-details-response.dto";

export class UserProfileResponseDto implements Partial<User> {
  @Expose()
  robloxUsername: User["robloxUsername"];

  @Expose()
  robloxDisplayName: User["robloxDisplayName"];

  @Expose()
  robloxUserId: User["robloxUserId"];

  @Expose()
  @DecimalTransform()
  totalInventoryValue: Decimal;

  @Expose()
  totalCompletedTrades: number;

  @Expose()
  @DecimalTransform()
  totalValueTraded: Decimal;

  @Expose()
  tradeStatusCounts: Record<TradeStatus, number>;

  @Expose()
  @Type(() => InventoryItemDetailsResponseDto)
  inventory: InventoryItemDetailsResponseDto[];
}
