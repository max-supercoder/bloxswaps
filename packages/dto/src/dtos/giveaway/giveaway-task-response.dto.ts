import type { GiveawayTask } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { GiveawayTaskRequestDto } from "./giveaway-task-request.dto";

export class GiveawayTaskResponseDto
  extends GiveawayTaskRequestDto
  implements Partial<GiveawayTask>
{
  @Expose()
  id: GiveawayTask["id"];
}
