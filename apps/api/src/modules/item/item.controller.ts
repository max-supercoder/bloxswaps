import { ItemDetailsResponseDto } from '@bloxswaps/dto';
import { Controller, Get, SerializeOptions } from '@nestjs/common';
import { Public } from '../auth/public.decorator';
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
}
