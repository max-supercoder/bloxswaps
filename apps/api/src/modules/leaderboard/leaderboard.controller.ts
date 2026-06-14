import { LeaderboardEntryResponseDto } from "@bloxswaps/dto";
import { Controller, Get, SerializeOptions } from "@nestjs/common";
import { Public } from "../auth/public.decorator";
import { LeaderboardService } from "./leaderboard.service";

@Public()
@Controller("leaderboard")
export class LeaderboardController {
  constructor(private leaderboardService: LeaderboardService) {}

  @Get("inventory")
  @SerializeOptions({ type: LeaderboardEntryResponseDto })
  async getInventoryLeaderboard() {
    return await this.leaderboardService.getInventoryLeaderboard();
  }
}
