import { Expose } from "class-transformer";

export class TradeNextCancellationCooldownResponseDto {
  @Expose()
  cooldownSeconds: number;
}
