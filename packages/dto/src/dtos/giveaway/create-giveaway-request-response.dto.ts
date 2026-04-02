import type { Giveaway } from "@bloxswaps/database";
import { Type } from "class-transformer";
import {
  ArrayNotEmpty,
  IsArray,
  IsDate,
  IsInt,
  IsISO6391,
  IsNotEmpty,
  IsPositive,
  IsString,
  ValidateNested,
} from "class-validator";
import { GiveawayItemsRequestResponseDto } from "./giveaway-items-request-response.dto";
import { GiveawayTaskRequestResponseDto } from "./giveaway-task-request-response.dto";

export class CreateGiveawayRequestResponseDto implements Partial<Giveaway> {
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
  @Type(() => GiveawayTaskRequestResponseDto)
  tasks: GiveawayTaskRequestResponseDto[];

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayItemsRequestResponseDto)
  items: GiveawayItemsRequestResponseDto[];

  @IsNotEmpty()
  @IsString()
  @IsISO6391()
  languageCode: string;
}
