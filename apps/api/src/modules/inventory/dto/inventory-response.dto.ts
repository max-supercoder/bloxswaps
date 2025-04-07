import { UserInventory } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import { ItemResponseDto } from 'src/modules/item/dto/item-response.dto';

export class InventoryResponseDto implements Partial<UserInventory> {
  @Expose()
  quantity: UserInventory['quantity'];
  @Expose()
  @Type(() => ItemResponseDto)
  itemDetails: ItemResponseDto;
}
