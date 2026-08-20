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
import { GiveawayItemRequestDto } from "./giveaway-item-request.dto";
import { GiveawayTaskRequestDto } from "./giveaway-task-request.dto";
import { UpdateGiveawayTaskRequestDto } from "./update-giveaway-task-request.dto";

export class UpdateGiveawayRequestDto implements Partial<Giveaway> {
  @Expose()
  @IsOptional()
  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  startsAt?: Giveaway["startsAt"];

  @Expose()
  @IsOptional()
  @IsNotEmpty()
  @IsDate()
  @Type(() => Date)
  endsAt?: Giveaway["endsAt"];

  @Expose()
  @IsOptional()
  @IsInt()
  @IsPositive()
  winnerCount?: Giveaway["winnerCount"];

  @Expose()
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayTaskRequestDto)
  tasks?: GiveawayTaskRequestDto[];

  @Expose()
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => UpdateGiveawayTaskRequestDto)
  taskUpdates?: UpdateGiveawayTaskRequestDto[];

  @Expose()
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => GiveawayItemRequestDto)
  items?: GiveawayItemRequestDto[];

  @Expose()
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  @IsISO6391()
  languageCode?: Giveaway["languageCode"];
}
