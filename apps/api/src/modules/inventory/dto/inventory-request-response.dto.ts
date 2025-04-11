import { TradeResponseBotDto } from '@api/src/modules/trade/dto/create-trade-response.dto';
import { Expose, Type } from 'class-transformer';
import { InventoryRequestDto } from './inventory-request.dto';

export class InventoryRequestResponseDto {
  @Expose()
  @Type(() => InventoryRequestDto)
  inventoryRequest: InventoryRequestDto;

  @Expose()
  @Type(() => TradeResponseBotDto)
  bot: TradeResponseBotDto;

  constructor(inventoryRequest: InventoryRequestDto, bot: TradeResponseBotDto) {
    this.inventoryRequest = inventoryRequest;
    this.bot = bot;
  }
}
