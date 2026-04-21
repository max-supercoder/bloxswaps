import {
  AuthenticatedSession,
  PartialSession,
} from "@api/src/common/types/session.types";
import { GiveawayResponseDto } from "@bloxswaps/dto";
import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  SerializeOptions,
  Session,
} from "@nestjs/common";
import { Public } from "../auth/public.decorator";
import { GiveawayService } from "./giveaway.service";

@Controller("/giveaways")
export class GiveawayController {
  constructor(private readonly giveawayService: GiveawayService) {}

  @Post("tasks/:giveawayTaskId/completions")
  async completeGiveawayTask(
    @Param("giveawayTaskId", ParseIntPipe) giveawayTaskId: number,
    @Session() session: AuthenticatedSession,
  ) {
    await this.giveawayService.completeGiveawayTask(
      giveawayTaskId,
      session.user.id,
    );
  }

  @Get("active")
  @Public()
  @SerializeOptions({ type: GiveawayResponseDto })
  async getActiveGiveaways(@Session() session: PartialSession) {
    return await this.giveawayService.getActiveGiveaways(session.user?.id);
  }
}
