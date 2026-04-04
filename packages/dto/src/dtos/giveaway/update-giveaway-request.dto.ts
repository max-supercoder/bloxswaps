import type { Giveaway } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import {
  ArrayNotEmpty,
  IsArray,
  IsDate,
  IsInt,
  IsISO6391,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  ValidateNested,
} from "class-validator";
import { GiveawayItemsRequestResponseDto } from "./giveaway-items-request-response.dto";
import { GiveawayTaskRequestResponseDto } from "./giveaway-task-request-response.dto";

export class UpdateGiveawayRequestDto implements Partial<Giveaway> {
  @Expose()
  @IsOptional()
  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  startsAt?: Date;

  @Expose()
  @IsOptional()
  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  endsAt?: Date;

  @Expose()
  @IsOptional()
  @IsInt()
  @IsPositive()
  winnerCount?: number;

  @Expose()
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayTaskRequestResponseDto)
  tasks?: GiveawayTaskRequestResponseDto[];

  @Expose()
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayItemsRequestResponseDto)
  items?: GiveawayItemsRequestResponseDto[];

  @Expose()
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  @IsISO6391()
  languageCode?: string;
}
