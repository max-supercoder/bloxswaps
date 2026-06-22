import type { GiveawayTask, GiveawayTaskCompletion } from "@bloxswaps/database";
import { Expose, Transform } from "class-transformer";
import { GiveawayTaskRequestDto } from "./giveaway-task-request.dto";

export class GiveawayTaskResponseDto
  extends GiveawayTaskRequestDto
  implements Partial<GiveawayTask>
{
  @Expose()
  id: GiveawayTask["id"];

  giveawayTaskCompletions?: GiveawayTaskCompletion[];

  @Expose()
  @Transform(
    ({ obj }) =>
      obj.giveawayTaskCompletions
        ? obj.giveawayTaskCompletions.length > 0
        : undefined,
    {
      toClassOnly: true,
    },
  )
  completed?: boolean;
}
