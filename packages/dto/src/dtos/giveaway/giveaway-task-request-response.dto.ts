import { type GiveawayTask, GiveawayTaskType } from "@bloxswaps/database";
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  IsUrl,
} from "class-validator";

export class GiveawayTaskRequestResponseDto implements Partial<GiveawayTask> {
  @IsNotEmpty()
  @IsEnum(GiveawayTaskType)
  type: GiveawayTaskType;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsInt()
  @IsPositive()
  entries: number;

  @IsNotEmpty()
  @IsString()
  @IsUrl()
  url: string;
}
