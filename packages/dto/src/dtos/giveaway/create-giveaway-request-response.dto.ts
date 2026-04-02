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
import { GiveawayItemsRequestResponseDto } from "./giveaway-items-request-response.dto";
import { GiveawayTaskRequestResponseDto } from "./giveaway-task-request-response.dto";

export class CreateGiveawayRequestResponseDto implements Partial<Giveaway> {
  @Expose()
  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  startsAt: Date;

  @Expose()
  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  endsAt: Date;

  @Expose()
  @IsInt()
  @IsPositive()
  winnerCount: number;

  @Expose()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayTaskRequestResponseDto)
  tasks: GiveawayTaskRequestResponseDto[];

  @Expose()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayItemsRequestResponseDto)
  items: GiveawayItemsRequestResponseDto[];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @IsISO6391()
  languageCode: string;
}
