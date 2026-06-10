import { Expose, Type } from "class-transformer";

type Constructor<T = unknown> = new (...args: unknown[]) => T;

export function PaginatedResponseDto<T, M>(
  ItemDto: Constructor<T>,
  MetaDto: Constructor<M>,
) {
  class PaginatedResponse {
    @Expose()
    @Type(() => ItemDto)
    items: T[];

    @Expose()
    @Type(() => MetaDto)
    meta: M;
  }
  return PaginatedResponse;
}
