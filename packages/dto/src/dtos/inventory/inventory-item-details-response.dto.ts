import { UserInventory } from '@bloxswaps/database';
import { Expose } from 'class-transformer';
import { ItemDetailsResponseDto } from '../item/item-details-response.dto';

export class InventoryResponseDto extends ItemDetailsResponseDto implements Partial<UserInventory> {
  @Expose()
  quantity: UserInventory['quantity'];
}
