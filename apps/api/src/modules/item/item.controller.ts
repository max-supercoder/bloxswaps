import {
  type SsePingEvent,
  sseKeepalive$,
} from "@api/src/constants/sse.constants";
import type { ItemDetails } from "@bloxswaps/database";
import {
  ItemDetailsQuantityResponseDto,
  ItemHoldersResponseDto,
  RelatedItemsResponseDto,
  ValueSheetItemResponseDto,
} from "@bloxswaps/dto";
import { Controller, Get, Param, SerializeOptions, Sse } from "@nestjs/common";
import { merge, Observable } from "rxjs";
import { Public } from "../auth/public.decorator";
import { ItemService } from "./item.service";
import { ItemQuantityMessageEvent } from "./item-quantity-message-event.interface";

@Controller("items")
export class ItemController {
  constructor(private itemsService: ItemService) {}

  @Get()
  @Public()
  @SerializeOptions({ type: ItemDetailsQuantityResponseDto })
  async getItemsWithCurrentPrice() {
    return await this.itemsService.getItemsWithPrices();
  }

  @Sse("updates")
  @Public()
  getItemQuantityUpdates(): Observable<
    ItemQuantityMessageEvent | SsePingEvent
  > {
    return merge(this.itemsService.getItemQuantityUpdates(), sseKeepalive$);
  }

  @Get("value-sheet")
  @Public()
  @SerializeOptions({ type: ValueSheetItemResponseDto })
  async getValueSheetItems() {
    return await this.itemsService.getValueSheetItems();
  }

  @Get(":itemDetailsId/related")
  @Public()
  @SerializeOptions({ type: RelatedItemsResponseDto })
  async getRelatedItems(
    @Param("itemDetailsId") itemDetailsId: ItemDetails["id"],
  ) {
    return await this.itemsService.getRelatedItems(itemDetailsId);
  }

  @Get(":itemDetailsId/holders")
  @Public()
  @SerializeOptions({ type: ItemHoldersResponseDto })
  async getItemHolders(
    @Param("itemDetailsId") itemDetailsId: ItemDetails["id"],
  ) {
    return await this.itemsService.getItemHolders(itemDetailsId);
  }
}
