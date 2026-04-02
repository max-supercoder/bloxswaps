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

export class GiveawayTaskRequestResponseDto implements Partial<GiveawayTask> {
  @Expose()
  @IsNotEmpty()
  @IsEnum(GiveawayTaskType)
  type: GiveawayTaskType;

  @Expose()
  @IsString()
  @IsNotEmpty()
  description: string;

  @Expose()
  @IsInt()
  @IsPositive()
  entries: number;

  @Expose()
  @IsNotEmpty()
  @IsString()
  @IsUrl()
  url: string;
}
