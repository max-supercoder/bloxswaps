import { type GiveawayTask, GiveawayTaskType } from "@bloxswaps/database";
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
} from "class-validator";

export class GiveawayTaskRequestDto implements Partial<GiveawayTask> {
  @IsNotEmpty()
  @IsEnum(GiveawayTaskType)
  type: GiveawayTaskType;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsInt()
  @IsPositive()
  entries: number;
}
