import { Expose, Type } from 'class-transformer';
import { PriceResponseDto } from '../../price/dto/price-response.dto';

@Expose()
export class InventoryItemDetailsDto {
  @Expose()
  id: string;

  @Expose()
  image: string | null;

  @Expose()
  displayName: string;

  @Expose()
  chroma: boolean;

  @Expose()
  type: string;

  @Expose()
  rarity: string;

  @Expose()
  availableQuantity: number;

  @Expose()
  stockLimit: number | null;

  @Expose()
  @Type(() => PriceResponseDto)
  prices: PriceResponseDto[];

  constructor(partial: Partial<InventoryItemDetailsDto>) {
    Object.assign(this, partial);
  }
}

@Expose()
export class InventoryItemDto {
  @Expose()
  id: string;

  @Expose()
  quantity: number;

  @Expose()
  @Type(() => InventoryItemDetailsDto)
  itemDetails: InventoryItemDetailsDto;

  constructor(partial: Partial<InventoryItemDto>) {
    Object.assign(this, partial);
    if (partial.itemDetails) {
      this.itemDetails = new InventoryItemDetailsDto(partial.itemDetails);
    }
  }
}
