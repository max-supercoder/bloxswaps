import type { AuthenticatedUser } from "@api/src/modules/auth/auth.types";
import type { Giveaway, GiveawayTask } from "@bloxswaps/database";
import {
  GiveawayResponseDto,
  GiveawayTaskCompletionResponseDto,
} from "@bloxswaps/dto";
import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  SerializeOptions,
} from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Public } from "../auth/public.decorator";
import { GiveawayService } from "./giveaway.service";

@Controller("/giveaways")
export class GiveawayController {
  constructor(private readonly giveawayService: GiveawayService) {}

  @Post("tasks/:giveawayTaskId/completions")
  async completeGiveawayTask(
    @Param("giveawayTaskId", ParseIntPipe) giveawayTaskId: GiveawayTask["id"],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.giveawayService.completeGiveawayTask(giveawayTaskId, user.id);
  }

  @Get("active")
  @Public()
  @SerializeOptions({ type: GiveawayResponseDto })
  async getActiveGiveaways(
    @Query("languageCode") languageCode?: Giveaway["languageCode"],
  ) {
    return await this.giveawayService.getActiveGiveaways(languageCode);
  }

  @Get(":giveawayId/completions")
  @SerializeOptions({ type: GiveawayTaskCompletionResponseDto })
  async getGiveawayTaskCompletions(
    @Param("giveawayId", ParseIntPipe) giveawayId: Giveaway["id"],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return await this.giveawayService.getGiveawayTaskCompletions(
      giveawayId,
      user.id,
    );
  }

  @Get("winners")
  @Public()
  @SerializeOptions({ type: GiveawayResponseDto })
  async getRecentWinners() {
    return await this.giveawayService.getRecentWinners();
  }
}
