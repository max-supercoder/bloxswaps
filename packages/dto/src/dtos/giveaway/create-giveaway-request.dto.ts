import type { Giveaway } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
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
import { GiveawayItemRequestDto } from "./giveaway-item-request.dto";
import { GiveawayTaskRequestDto } from "./giveaway-task-request.dto";

export class CreateGiveawayRequestDto implements Partial<Giveaway> {
  @Expose()
  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  startsAt: Giveaway["startsAt"];

  @Expose()
  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  endsAt: Giveaway["endsAt"];

  @Expose()
  @IsInt()
  @IsPositive()
  winnerCount: Giveaway["winnerCount"];

  @Expose()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayTaskRequestDto)
  tasks: GiveawayTaskRequestDto[];

  @Expose()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayItemRequestDto)
  items: GiveawayItemRequestDto[];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @IsISO6391()
  languageCode: Giveaway["languageCode"];
}
