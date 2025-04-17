import { Expose, Type } from 'class-transformer';
import { InventoryRequestDto } from './inventory-request.dto';
import { BotResponseDto } from '../bot/bot-response.dto';

export class InventoryRequestResponseDto {
  @Expose()
  @Type(() => InventoryRequestDto)
  inventoryRequest: InventoryRequestDto;

  @Expose()
  @Type(() => BotResponseDto)
  bot: BotResponseDto;

  constructor(inventoryRequest: InventoryRequestDto, bot: BotResponseDto) {
    this.inventoryRequest = inventoryRequest;
    this.bot = bot;
  }
}
