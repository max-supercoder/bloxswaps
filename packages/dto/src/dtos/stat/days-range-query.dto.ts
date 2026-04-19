import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";

export const MAX_STAT_DAYS = 365;

/**
 * Shared query DTO for stat endpoints that accept a `?days=` window.
 * `@Type(() => Number)` performs the string→number coercion for query-string
 * values when used with `ValidationPipe({ transform: true })`.
 */
export class DaysRangeQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_STAT_DAYS)
  days?: number;
}
