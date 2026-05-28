import type { ItemGroup } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { ItemDetailsBaseResponseDto } from "./item-details-base-response.dto";

export class ItemWithGroupsResponseDto extends ItemDetailsBaseResponseDto {
  @Expose()
  groupIds: ItemGroup["id"][];
}
