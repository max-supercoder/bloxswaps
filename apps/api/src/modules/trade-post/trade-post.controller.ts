import { TradePost } from "@bloxswaps/database";
import {
  CreateTradePostRequestDto,
  TradePostResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { AuthenticatedUser } from "../auth/auth.types";
import { CurrentUser } from "../auth/current-user.decorator";
import { Public } from "../auth/public.decorator";
import { TradePostService } from "./trade-post.service";

@Controller("trade-posts")
export class TradePostController {
  constructor(private readonly tradePostService: TradePostService) {}

  @Post()
  @SerializeOptions({ type: TradePostResponseDto })
  async createTradePost(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ValidationPipe({ whitelist: true }))
    args: CreateTradePostRequestDto,
  ) {
    return await this.tradePostService.createTradePost(user.id, args);
  }

  @Public()
  @Get(":tradePostId")
  @SerializeOptions({ type: TradePostResponseDto })
  async getTradePost(
    @Param("tradePostId") tradePostId: TradePost["id"],
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return await this.tradePostService.getTradePost(tradePostId, user?.id);
  }

  @Delete(":tradePostId")
  async deleteTradePost(
    @Param("tradePostId") tradePostId: TradePost["id"],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.tradePostService.deleteTradePost(tradePostId, user.id);
  }

  @Post(":tradePostId/refresh")
  async refreshTradePost(
    @Param("tradePostId") tradePostId: TradePost["id"],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.tradePostService.refreshTradePost(tradePostId, user.id);
  }
}
