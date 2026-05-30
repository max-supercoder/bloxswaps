import type { ItemDetails, ItemGroup } from "@bloxswaps/database";
import { ItemGroupType } from "@bloxswaps/database";
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsString,
} from "class-validator";

export class CreateItemGroupRequestDto {
  @IsString()
  @IsNotEmpty()
  name: ItemGroup["name"];

  @IsEnum(ItemGroupType)
  type: ItemGroup["type"];

  @IsBoolean()
  isPublic: ItemGroup["isPublic"];

  @IsArray()
  @IsString({ each: true })
  itemIds: ItemDetails["id"][];
}
