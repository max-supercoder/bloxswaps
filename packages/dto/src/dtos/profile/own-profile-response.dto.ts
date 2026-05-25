import type { TradeStatus } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { UserProfileResponseDto } from "./user-profile-response.dto";

export class OwnProfileResponseDto extends UserProfileResponseDto {
  @Expose()
  tradeStatusCounts: Record<TradeStatus, number>;
}
