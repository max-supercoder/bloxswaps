import type { Giveaway } from "@bloxswaps/database";
import { Type } from "class-transformer";
import {
  ArrayNotEmpty,
  IsArray,
  IsDate,
  IsInt,
  IsNotEmpty,
  IsPositive,
  ValidateNested,
} from "class-validator";
import { GiveawayItemsRequestDto } from "./giveaway-items-request.dto";
import { GiveawayTaskRequestDto } from "./giveaway-task-request.dto";

export class CreateGiveawayRequestDto implements Partial<Giveaway> {
  @IsNotEmpty()
  @IsDate()
  startsAt: Date;

  @IsNotEmpty()
  @IsDate()
  endsAt: Date;

  @IsInt()
  @IsPositive()
  winnerCount: number;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayTaskRequestDto)
  tasks: GiveawayTaskRequestDto[];

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayItemsRequestDto)
  items: GiveawayItemsRequestDto[];
}
