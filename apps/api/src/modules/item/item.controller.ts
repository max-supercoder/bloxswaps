import {
  type SsePingEvent,
  sseKeepalive$,
} from "@api/src/constants/sse.constants";
import {
  ItemDetailsQuantityResponseDto,
  RelatedItemsResponseDto,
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

  @Get(":itemDetailsId/related")
  @Public()
  @SerializeOptions({ type: RelatedItemsResponseDto })
  async getRelatedItems(@Param("itemDetailsId") itemDetailsId: string) {
    return await this.itemsService.getRelatedItems(itemDetailsId);
  }
}
