import { Expose } from "class-transformer";

export class TradeVolumePointDto {
  @Expose()
  date: Date;

  @Expose()
  buys: number;

  @Expose()
  sells: number;
}
