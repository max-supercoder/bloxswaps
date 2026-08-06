import { ContentStatus, type Post } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { IsDate, IsEnum, IsNotEmpty, IsOptional } from "class-validator";

export class UpdatePostStatusRequestDto implements Partial<Post> {
  @Expose()
  @IsNotEmpty()
  @IsEnum(ContentStatus)
  status: Post["status"];

  /** Required when status is SCHEDULED; the cron publishes once it passes. */
  @Expose()
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  scheduledFor?: Post["scheduledFor"];
}
