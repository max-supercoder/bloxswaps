import { ItemDetailsResponseDto } from '@bloxswaps/dto';
import { Controller, Get, SerializeOptions, Sse } from '@nestjs/common';
import { Observable } from 'rxjs';
import { Public } from '../auth/public.decorator';
import { ItemQuantityMessageEvent } from './item-quantity-message-event.interface';
import { ItemService } from './item.service';

@Controller('items')
export class ItemController {
  constructor(private itemsService: ItemService) {}

  @Get()
  @Public()
  @SerializeOptions({ type: ItemDetailsResponseDto })
  async getItemsWithCurrentPrice() {
    return await this.itemsService.getItemsWithPrices();
  }

  @Sse('updates')
  @Public()
  getItemQuantityUpdates(): Observable<ItemQuantityMessageEvent> {
    return this.itemsService.getItemQuantityUpdates();
  }
}
