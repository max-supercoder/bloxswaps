import type { GiveawayTask } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class GiveawayTaskResponseDto implements Partial<GiveawayTask> {
  @Expose()
  id: GiveawayTask["id"];

  @Expose()
  type: GiveawayTask["type"];

  @Expose()
  description: GiveawayTask["description"];

  @Expose()
  entries: GiveawayTask["entries"];

  @Expose()
  url: GiveawayTask["url"];
}
