import type { ItemGroup } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { ItemBaseResponseDto } from "./item-base-response.dto";

export class ItemWithGroupsResponseDto extends ItemBaseResponseDto {
  @Expose()
  groupIds: ItemGroup["id"][];
}
