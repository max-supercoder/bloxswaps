import { Expose } from "class-transformer";

export class TradeVolumePointResponseDto {
  @Expose()
  date: Date;

  @Expose()
  buys: number;

  @Expose()
  sells: number;
}
