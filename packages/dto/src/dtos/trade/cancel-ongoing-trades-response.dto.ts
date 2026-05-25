import { Expose } from "class-transformer";

export class CancelOngoingTradesResponseDto {
  @Expose()
  cooldownExpiresAt: Date | null;
}
