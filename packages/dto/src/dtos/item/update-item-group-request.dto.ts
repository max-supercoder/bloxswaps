import type { ItemDetails, ItemGroup } from "@bloxswaps/database";
import { IsArray, IsBoolean, IsOptional, IsString } from "class-validator";

export class UpdateItemGroupRequestDto {
  @IsOptional()
  @IsString()
  name?: ItemGroup["name"];

  @IsOptional()
  @IsBoolean()
  isPublic?: ItemGroup["isPublic"];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  itemIds?: ItemDetails["id"][];
}
