import { Expose, Type } from 'class-transformer';
import { InventoryRequestDto } from './inventory-request.dto';
import { TradeResponseBotDto } from '../trade/create-trade-response.dto';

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
