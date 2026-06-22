import { type GiveawayTask, GiveawayTaskType } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  IsUrl,
} from "class-validator";

export class GiveawayTaskRequestDto implements Partial<GiveawayTask> {
  @Expose()
  @IsNotEmpty()
  @IsEnum(GiveawayTaskType)
  type: GiveawayTask["type"];

  @Expose()
  @IsString()
  @IsNotEmpty()
  description: GiveawayTask["description"];

  @Expose()
  @IsInt()
  @IsPositive()
  entries: GiveawayTask["entries"];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @IsUrl()
  url: GiveawayTask["url"];
}
