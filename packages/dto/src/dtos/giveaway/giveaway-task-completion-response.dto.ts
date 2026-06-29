import type { GiveawayTaskCompletion } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class GiveawayTaskCompletionResponseDto
  implements Pick<GiveawayTaskCompletion, "giveawayTaskId">
{
  @Expose()
  giveawayTaskId: GiveawayTaskCompletion["giveawayTaskId"];
}
