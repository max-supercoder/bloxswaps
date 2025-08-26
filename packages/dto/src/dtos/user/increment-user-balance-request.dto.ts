import { Expose } from 'class-transformer';

export class IncrementUserBalanceRequestDto {
  @Expose()
  siteBalanceIncrement: number;
}
