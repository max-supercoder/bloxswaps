import { Expose } from "class-transformer";

export class OffsetPaginationMetaDto {
  @Expose()
  total: number;

  @Expose()
  page: number;

  @Expose()
  pageSize: number;

  @Expose()
  totalPages: number;
}
