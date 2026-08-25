import {
  CreateTradePostRequestDto,
  TradePostResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { AuthenticatedUser } from "../auth/auth.types";
import { CurrentUser } from "../auth/current-user.decorator";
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
}
