import { Expose } from 'class-transformer';

export class HomepageStatsResponseDto {
  @Expose()
  totalUsers: number;

  @Expose()
  totalCompletedTrades: number;
}
