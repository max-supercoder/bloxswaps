import { SSE_KEEPALIVE_INTERVAL_MS } from "@api/src/constants/sse.constants";
import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
import { CreateTradeRequestDto, TradeResponseDto } from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  type MessageEvent,
  Param,
  Post,
  SerializeOptions,
  Session,
  Sse,
  ValidationPipe,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { interval, map, merge, Observable } from "rxjs";
import { TradeService } from "./trade.service";

@Controller("trades")
export class TradeController {
  constructor(private tradeService: TradeService) {}

  @Post()
  @SerializeOptions({ type: TradeResponseDto })
  async createTrade(
    @Body(new ValidationPipe()) args: CreateTradeRequestDto,
    @Session() session: AuthenticatedSession,
  ): Promise<TradeResponseDto> {
    return await this.tradeService.createTrade(args, session);
  }

  @Delete()
  async cancelOngoingTrades(@Session() session: AuthenticatedSession) {
    return await this.tradeService.cancelOngoingTrades(session.user.id);
  }

  @Get("active")
  @SerializeOptions({ type: TradeResponseDto })
  async getActiveTrade(
    @Session() session: AuthenticatedSession,
  ): Promise<TradeResponseDto> {
    return await this.tradeService.getUserActiveTrade(session.user.id);
  }

  @Get("past")
  @SerializeOptions({ type: TradeResponseDto })
  async getUserPastTrades(
    @Session() session: AuthenticatedSession,
  ): Promise<TradeResponseDto[]> {
    return await this.tradeService.getUserPastTrades(session.user.id);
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
  ): Observable<MessageEvent> {
    const updates$ = this.tradeService
      .getTradeStatusUpdates(tradeId, session.user.id)
      .pipe(
        map(
          (trade): MessageEvent => ({
            data: plainToInstance(TradeResponseDto, trade, {
              excludeExtraneousValues: true,
            }),
          }),
        ),
      );

    // Periodic ping keeps ALB from idle-killing the connection. The global
    // ResponseInterceptor wraps every emission in { success, data }, so the
    // ping reaches the client as a normal message - clients filter it by
    // checking `type === "ping"`.
    const keepalive$ = interval(SSE_KEEPALIVE_INTERVAL_MS).pipe(
      map((): MessageEvent => ({ data: { type: "ping" } })),
    );

    return merge(updates$, keepalive$);
  }
}
