import { Expose } from 'class-transformer';

@Expose()
export class InventoryRequestDto {
  @Expose()
  id: string;

  @Expose()
  createdAt: Date;

  @Expose()
  completedAt: Date | null;
}
