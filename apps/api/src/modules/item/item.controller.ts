import { ItemsService } from './item.service';
import { Public } from '../auth/public.decorator';
import { Controller, Get, SerializeOptions } from '@nestjs/common';
import { ItemDetailsResponseDto } from '@bloxswaps/dto';

@Controller('items')
export class ItemsController {
  constructor(private itemsService: ItemsService) {}

  @Get()
  @Public()
  @SerializeOptions({ type: ItemDetailsResponseDto })
  async getItemsWithCurrentPrice() {
    return await this.itemsService.getItemsWithPrices();
  }
}
