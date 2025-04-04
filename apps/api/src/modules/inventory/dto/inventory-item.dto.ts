import { Expose, Transform, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsPositive, IsString, ValidateNested } from 'class-validator';

@Expose()
export class InventoryItemPriceDto {
  @Expose()
  @IsNumber()
  @Transform(({ value }) => Number(value))
  buyPrice: number;

  @Expose()
  @IsNumber()
  @Transform(({ value }) => Number(value))
  sellPrice: number;

  @Expose()
  @IsNumber()
  @Transform(({ value }) => Number(value))
  marketPrice: number;

  constructor(partial: Partial<InventoryItemPriceDto>) {
    Object.assign(this, partial);
  }
}

@Expose()
export class InventoryItemDetailsDto {
  @Expose()
  @IsString()
  id: string;

  @Expose()
  @IsOptional()
  @IsString()
  image: string | null;

  @Expose()
  @IsString()
  displayName: string;

  @Expose()
  @IsBoolean()
  chroma: boolean;

  @Expose()
  @IsString()
  type: string;

  @Expose()
  @IsString()
  rarity: string;

  @Expose()
  @IsInt()
  @IsPositive()
  availableQuantity: number;

  @Expose()
  @IsOptional()
  @IsInt()
  @IsPositive()
  stockLimit: number | null;

  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InventoryItemPriceDto)
  prices: InventoryItemPriceDto[];

  constructor(partial: Partial<InventoryItemDetailsDto>) {
    Object.assign(this, partial);
    if (partial.prices) {
      this.prices = partial.prices.map(p => new InventoryItemPriceDto(p));
    }
  }
}

@Expose()
export class InventoryItemDto {
  @Expose()
  @IsString()
  id: string;

  @Expose()
  @IsInt()
  @IsPositive()
  quantity: number;

  @Expose()
  @ValidateNested()
  @Type(() => InventoryItemDetailsDto)
  itemDetails: InventoryItemDetailsDto;

  constructor(partial: Partial<InventoryItemDto>) {
    Object.assign(this, partial);
    if (partial.itemDetails) {
      this.itemDetails = new InventoryItemDetailsDto(partial.itemDetails);
    }
  }
} 