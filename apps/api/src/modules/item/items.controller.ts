import { ItemsService } from './items.service';
import { Public } from '../auth/public.decorator';
import { ItemResponseDto } from './dto/item-response.dto';
import { Controller, Get, SerializeOptions } from '@nestjs/common';

@Controller('items')
export class ItemsController {
  constructor(private itemsService: ItemsService) {}

  @Get()
  @Public()
  @SerializeOptions({ type: ItemResponseDto, ignoreDecorators: true })
  async getItemsWithCurrentPrice() {
    return await this.itemsService.getItemsWithPrices();
  }
}
