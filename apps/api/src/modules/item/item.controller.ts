import { ItemDetailsResponseDto } from "@bloxswaps/dto";
import { Controller, Get, Param, SerializeOptions, Sse } from "@nestjs/common";
import { Observable } from "rxjs";
import { Public } from "../auth/public.decorator";
import { ItemService } from "./item.service";
import { ItemQuantityMessageEvent } from "./item-quantity-message-event.interface";

@Controller("items")
export class ItemController {
  constructor(private itemsService: ItemService) {}

  @Get()
  @Public()
  @SerializeOptions({ type: ItemDetailsResponseDto })
  async getItemsWithCurrentPrice() {
    return await this.itemsService.getItemsWithPrices();
  }

  @Sse("updates")
  @Public()
  getItemQuantityUpdates(): Observable<ItemQuantityMessageEvent> {
    return this.itemsService.getItemQuantityUpdates();
  }

  @Get(":inGameName")
  @Public()
  @SerializeOptions({ type: ItemDetailsResponseDto })
  async getItemByInGameName(@Param("inGameName") inGameName: string) {
    return await this.itemsService.getItemByInGameName(inGameName);
  }
}
