import { ItemDetails } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import { IsArray } from 'class-validator';
import { PriceResponseDto } from 'src/modules/price/dto/price-response.dto';

export class ItemResponseDto implements Partial<ItemDetails> {
  @Expose()
  @Type(() => PriceResponseDto)
  @IsArray()
  prices: PriceResponseDto[];
  @Expose()
  id: ItemDetails['id'];
  @Expose()
  availableQuantity: ItemDetails['availableQuantity'];
  @Expose()
  image: ItemDetails['image'];
  @Expose()
  displayName: ItemDetails['displayName'];
}
