import { InventoryRequest } from '@bloxswaps/database';
import { Expose } from 'class-transformer';

export class InventoryRequestResponseDto implements Partial<InventoryRequest> {
  @Expose()
  id: InventoryRequest['id'];
  @Expose()
  createdAt: InventoryRequest['createdAt'];
  @Expose()
  completedAt: InventoryRequest['completedAt'];
}
