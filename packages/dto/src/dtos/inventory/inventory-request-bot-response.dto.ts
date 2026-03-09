import { Expose, Type } from "class-transformer";
import { BotResponseDto } from "../bot/bot-response.dto";
import { InventoryRequestResponseDto } from "./inventory-request-response.dto";

export class InventoryRequestBotResponseDto {
  @Expose()
  @Type(() => InventoryRequestResponseDto)
  inventoryRequest: InventoryRequestResponseDto;

  @Expose()
  @Type(() => BotResponseDto)
  bot: BotResponseDto;

  constructor(
    inventoryRequest: InventoryRequestResponseDto,
    bot: BotResponseDto,
  ) {
    this.inventoryRequest = inventoryRequest;
    this.bot = bot;
  }
}
