import { Expose } from "class-transformer";

@Expose()
export class InventoryRequestResponseDto {
  @Expose()
  id: string;

  @Expose()
  createdAt: Date;

  @Expose()
  completedAt: Date | null;
}
