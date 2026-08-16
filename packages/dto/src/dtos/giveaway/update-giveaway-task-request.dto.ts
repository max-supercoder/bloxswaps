import type { GiveawayTask } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsInt, IsNotEmpty, IsPositive, IsString } from "class-validator";

// Only the description is editable
export class UpdateGiveawayTaskRequestDto implements Partial<GiveawayTask> {
  @Expose()
  @IsInt()
  @IsPositive()
  id: GiveawayTask["id"];

  @Expose()
  @IsString()
  @IsNotEmpty()
  description: GiveawayTask["description"];
}
