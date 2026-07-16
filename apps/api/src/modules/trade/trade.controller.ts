import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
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
  Session,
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
    @Session() session: AuthenticatedSession,
  ): Promise<TradeResponseDto> {
    return await this.tradeService.createTrade(args, session);
  }

  @Delete()
  @SerializeOptions({ type: CancelOngoingTradesResponseDto })
  async cancelOngoingTrades(
    @Session() session: AuthenticatedSession,
  ): Promise<CancelOngoingTradesResponseDto> {
    await this.tradeService.cancelOngoingTrades(session.user.id);
    const cooldownExpiresAt =
      await this.tradeCooldownService.getCooldownExpiresAt(session.user.id);
    return { cooldownExpiresAt };
  }

  @Delete("bot-trades/:botTradeId")
  @SerializeOptions({ type: CancelOngoingTradesResponseDto })
  async cancelBotTrade(
    @Param("botTradeId", ParseIntPipe) botTradeId: BotTrade["id"],
    @Session() session: AuthenticatedSession,
  ): Promise<CancelOngoingTradesResponseDto> {
    const tradeEnded = await this.tradeService.cancelBotTrade(
      session.user.id,
      botTradeId,
    );
    // A leg cancel only triggers a cooldown when it ends the whole trade — while the trade
    // keeps running the user isn't creating a new one, so there is nothing to report.
    const cooldownExpiresAt = tradeEnded
      ? await this.tradeCooldownService.getCooldownExpiresAt(session.user.id)
      : null;
    return { cooldownExpiresAt };
  }

  @Get("active")
  @SerializeOptions({ type: TradeResponseDto })
  async getActiveTrade(
    @Session() session: AuthenticatedSession,
  ): Promise<TradeResponseDto> {
    return await this.tradeService.getUserActiveTrade(session.user.id);
  }

  @Get("next-cancellation-cooldown")
  @SerializeOptions({ type: TradeNextCancellationCooldownResponseDto })
  async getNextCancellationCooldown(
    @Session() session: AuthenticatedSession,
  ): Promise<TradeNextCancellationCooldownResponseDto> {
    const cooldownSeconds =
      await this.tradeCooldownService.getNextCancellationCooldown(
        session.user.id,
      );
    return { cooldownSeconds };
  }

  @Get("past")
  @SerializeOptions({ type: OffsetPaginatedTradesResponseDto })
  async getUserPastTrades(
    @Session() session: AuthenticatedSession,
    @Query(new ValidationPipe({ transform: true }))
    pagination: OffsetPaginationQueryDto,
  ): Promise<OffsetPaginatedTradesResponseDto> {
    return await this.tradeService.getUserPastTrades(
      session.user.id,
      pagination,
    );
  }

  @Get(":tradeId")
  @SerializeOptions({ type: TradeResponseDto })
  async getUserTrade(
    @Param("tradeId") tradeId: string,
    @Session() session: AuthenticatedSession,
  ): Promise<TradeResponseDto> {
    return await this.tradeService.getUserTrade(tradeId, session.user.id);
  }
}
