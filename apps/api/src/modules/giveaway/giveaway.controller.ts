import { AuthenticatedSession } from "@api/src/common/types/session.types";
import { Controller, Param, ParseIntPipe, Post, Session } from "@nestjs/common";
import { GiveawayService } from "./giveaway.service";

@Controller("/giveaways")
export class GiveawayController {
  constructor(private readonly giveawayService: GiveawayService) {}

  @Post("tasks/:giveawayTaskId/complete")
  async completeGiveawayTask(
    @Param("giveawayTaskId", ParseIntPipe) giveawayTaskId: number,
    @Session() session: AuthenticatedSession,
  ) {
    await this.giveawayService.completeGiveawayTask(
      giveawayTaskId,
      session.user.id,
    );
  }
}
