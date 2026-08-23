import type { AuthenticatedUser } from "@api/src/modules/auth/auth.types";
import { CurrentUser } from "@api/src/modules/auth/current-user.decorator";
import { BotTrade } from "@bloxswaps/database";
import {
  CancelOngoingTradesResponseDto,
  CreateTradeRequestDto,
  OffsetPaginatedTradesResponseDto,
  OffsetPaginationQueryDto,
  TradeNextCancellationCooldownResponseDto,
  TradeResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { TradeService } from "./trade.service";
import { TradeCooldownService } from "./trade-cooldown.service";

@Controller("trades")
export class TradeController {
  constructor(
    private tradeService: TradeService,
    private tradeCooldownService: TradeCooldownService,
  ) {}

  @Post()
  @SerializeOptions({ type: TradeResponseDto })
  async createTrade(
    @Body(new ValidationPipe()) args: CreateTradeRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TradeResponseDto> {
    return await this.tradeService.createTrade(args, user);
  }

  @Delete()
  @SerializeOptions({ type: CancelOngoingTradesResponseDto })
  async cancelOngoingTrades(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CancelOngoingTradesResponseDto> {
    await this.tradeService.cancelOngoingTrades(user.id);
    const cooldownExpiresAt =
      await this.tradeCooldownService.getCooldownExpiresAt(user.id);
    return { cooldownExpiresAt };
  }

  @Delete("bot-trades/:botTradeId")
  @SerializeOptions({ type: CancelOngoingTradesResponseDto })
  async cancelBotTrade(
    @Param("botTradeId", ParseIntPipe) botTradeId: BotTrade["id"],
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CancelOngoingTradesResponseDto> {
    const tradeEnded = await this.tradeService.cancelBotTrade(
      user.id,
      botTradeId,
    );
    // A leg cancel only triggers a cooldown when it ends the whole trade — while the trade
    // keeps running the user isn't creating a new one, so there is nothing to report.
    const cooldownExpiresAt = tradeEnded
      ? await this.tradeCooldownService.getCooldownExpiresAt(user.id)
      : null;
    return { cooldownExpiresAt };
  }

  @Get("active")
  @SerializeOptions({ type: TradeResponseDto })
  async getActiveTrade(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TradeResponseDto> {
    return await this.tradeService.getUserActiveTrade(user.id);
  }

  @Get("next-cancellation-cooldown")
  @SerializeOptions({ type: TradeNextCancellationCooldownResponseDto })
  async getNextCancellationCooldown(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TradeNextCancellationCooldownResponseDto> {
    const cooldownSeconds =
      await this.tradeCooldownService.getNextCancellationCooldown(user.id);
    return { cooldownSeconds };
  }

  @Get("past")
  @SerializeOptions({ type: OffsetPaginatedTradesResponseDto })
  async getUserPastTrades(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ValidationPipe({ transform: true }))
    pagination: OffsetPaginationQueryDto,
  ): Promise<OffsetPaginatedTradesResponseDto> {
    return await this.tradeService.getUserPastTrades(user.id, pagination);
  }

  @Get(":tradeId")
  @SerializeOptions({ type: TradeResponseDto })
  async getUserTrade(
    @Param("tradeId") tradeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TradeResponseDto> {
    return await this.tradeService.getUserTrade(tradeId, user.id);
  }
}
