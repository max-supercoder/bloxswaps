import { Expose } from 'class-transformer';

export class TradeResponseDto {
  @Expose()
  createdAt: Date;
  @Expose()
  linkCode: string | null;
  @Expose()
  botId: string;

  constructor(createdAt: Date, linkCode: string | null, botId: string) {
    this.createdAt = createdAt;
    this.linkCode = linkCode;
    this.botId = botId;
  }
}
