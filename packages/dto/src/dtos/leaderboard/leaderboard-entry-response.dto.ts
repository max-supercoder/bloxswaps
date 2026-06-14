import type { User } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import type Decimal from "decimal.js";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";

export class LeaderboardEntryResponseDto implements Partial<User> {
  @Expose()
  rank: number;

  @Expose()
  robloxUsername: User["robloxUsername"];

  @Expose()
  robloxDisplayName: User["robloxDisplayName"];

  @Expose()
  robloxUserId: User["robloxUserId"];

  @Expose()
  @DecimalTransform()
  totalInventoryValue: Decimal;
}
