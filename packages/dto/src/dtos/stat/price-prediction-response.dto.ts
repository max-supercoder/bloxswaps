import { Expose } from "class-transformer";

export enum PricePredictionBadge {
  RISING = "RISING",
  STABLE = "STABLE",
  DROPPING = "DROPPING",
}

export class PricePredictionResponseDto {
  @Expose()
  badge: PricePredictionBadge;

  @Expose()
  reason: string;
}
