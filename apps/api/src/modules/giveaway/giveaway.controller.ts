import {
  AuthenticatedSession,
  PartialSession,
} from "@api/src/modules/auth/auth.types";
import { Giveaway, GiveawayTask } from "@bloxswaps/database";
import { GiveawayResponseDto } from "@bloxswaps/dto";
import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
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
    @Param("giveawayTaskId", ParseIntPipe) giveawayTaskId: GiveawayTask["id"],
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
  async getActiveGiveaways(
    @Session() session: PartialSession,
    @Query("languageCode") languageCode?: Giveaway["languageCode"],
  ) {
    return await this.giveawayService.getActiveGiveaways(
      session.user?.id,
      languageCode,
    );
  }

  @Get("winners")
  @Public()
  @SerializeOptions({ type: GiveawayResponseDto })
  async getRecentWinners() {
    return await this.giveawayService.getRecentWinners();
  }
}
