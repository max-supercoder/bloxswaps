import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
import {
  CreateTradeRequestDto,
  OffsetPaginatedTradesResponseDto,
  OffsetPaginationQueryDto,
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
  ValidationPipe,
} from "@nestjs/common";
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
