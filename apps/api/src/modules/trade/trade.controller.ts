import {
  type SsePingEvent,
  sseKeepalive$,
} from "@api/src/constants/sse.constants";
import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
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
  Post,
  Query,
  SerializeOptions,
  Session,
  Sse,
  ValidationPipe,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { map, merge, Observable } from "rxjs";
import { TradeService } from "./trade.service";
import { TradeCooldownService } from "./trade-cooldown.service";
import { TradeStatusMessageEvent } from "./trade-status-message-event.interface";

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

  @Sse(":tradeId/updates")
  getTradeStatusUpdates(
    @Param("tradeId") tradeId: string,
    @Session() session: AuthenticatedSession,
  ): Observable<TradeStatusMessageEvent | SsePingEvent> {
    const updates$ = this.tradeService
      .getTradeStatusUpdates(tradeId, session.user.id)
      .pipe(
        map(
          (trade): TradeStatusMessageEvent => ({
            data: plainToInstance(TradeResponseDto, trade, {
              excludeExtraneousValues: true,
            }),
          }),
        ),
      );

    return merge(updates$, sseKeepalive$);
  }
}
