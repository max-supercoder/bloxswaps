import { ItemResponseDto } from '@api/src/modules/item/dto/item-response.dto';
import { UserInventory } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';

export class InventoryResponseDto implements Partial<UserInventory> {
  @Expose()
  quantity: UserInventory['quantity'];
  @Expose()
  @Type(() => ItemResponseDto)
  itemDetails: ItemResponseDto;
}
