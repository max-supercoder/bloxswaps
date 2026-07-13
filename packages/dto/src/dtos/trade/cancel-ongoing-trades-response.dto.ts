import { Expose } from "class-transformer";

export class CancelOngoingTradesResponseDto {
  // Seconds left before the user may create a new trade; 0 when no cooldown is active
  @Expose()
  cooldownSeconds: number;
}
