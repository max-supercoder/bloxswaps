import { ItemResponseDto } from '@api/src/modules/item/dto/item-response.dto';
import { UserInventory } from '@bloxswaps/database';
import { Expose } from 'class-transformer';

export class InventoryResponseDto extends ItemResponseDto implements Partial<UserInventory> {
  @Expose()
  quantity: UserInventory['quantity'];
}
