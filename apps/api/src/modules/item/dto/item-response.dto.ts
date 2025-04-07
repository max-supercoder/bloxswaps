import { ItemDetails, Price } from '@bloxswaps/database';
import { Expose, Transform, Type } from 'class-transformer';
import { PriceResponseDto } from 'src/modules/price/dto/price-response.dto';

export class ItemResponseDto implements Partial<ItemDetails> {
  @Type(() => PriceResponseDto)
  prices: Price[];

  @Expose()
  id: ItemDetails['id'];

  @Expose()
  availableQuantity: ItemDetails['availableQuantity'];

  @Expose()
  image: ItemDetails['image'];

  @Expose()
  displayName: ItemDetails['displayName'];

  @Expose()
  chroma: ItemDetails['chroma'];

  @Expose()
  rarity: ItemDetails['rarity'];

  @Expose()
  type: ItemDetails['type'];

  @Expose()
  @Type(() => PriceResponseDto)
  // This way because in classToPlain call in interceptor price has value
  // from previous plainToClass call
  @Transform(({ value, obj }) => value || (obj.prices ? obj.prices[0] : undefined))
  currentPrices: PriceResponseDto;
}
