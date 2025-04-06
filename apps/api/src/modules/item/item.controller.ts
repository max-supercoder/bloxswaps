import { ItemsService } from './item.service';
import { Public } from '../auth/public.decorator';
import { ItemResponseDto } from './dto/item-response.dto';
import { Controller, Get, SerializeOptions } from '@nestjs/common';
import { plainToInstance, classToPlain } from 'class-transformer';

@Controller('items')
export class ItemsController {
  constructor(private itemsService: ItemsService) {}

  @Get()
  @Public()
  @SerializeOptions({ type: ItemResponseDto })
  async getItemsWithCurrentPrice() {
    return await this.itemsService.getItemsWithPrices();
  }
}
