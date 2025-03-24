import { Trade } from '@bloxswaps/database';
import { Expose } from 'class-transformer';

export class TradeResponseDto implements Partial<Trade> {
  @Expose()
  id: number;
  @Expose()
  createdAt: Date;

  constructor(partial: Partial<TradeResponseDto>) {
    Object.assign(this, partial);
  }
}
