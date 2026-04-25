import { IsArray, IsBoolean, IsOptional, IsString } from "class-validator";

export class UpdateItemGroupRequestDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  addItemIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  removeItemIds?: string[];
}
