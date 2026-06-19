import type { User, UserInventory } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class ItemHolderResponseDto {
  @Expose()
  robloxUsername: User["robloxUsername"];

  @Expose()
  robloxDisplayName: User["robloxDisplayName"];

  @Expose()
  robloxUserId: User["robloxUserId"];

  @Expose()
  quantity: UserInventory["quantity"];
}
