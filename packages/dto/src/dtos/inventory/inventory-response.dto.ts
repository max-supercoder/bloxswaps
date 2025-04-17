import { UserInventory } from '@bloxswaps/database';
import { Expose } from 'class-transformer';
import { ItemResponseDto } from '../item/item-response.dto';

export class InventoryResponseDto extends ItemResponseDto implements Partial<UserInventory> {
  @Expose()
  quantity: UserInventory['quantity'];
}
