import { AuthenticatedSession } from '@api/src/common/types/session.types';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  SerializeOptions,
  Session,
  ValidationPipe,
} from '@nestjs/common';
import { TradeResponseDto } from './dto/create-trade-response.dto';
import { CreateTradeDto } from './dto/create-trade.dto';
import { DetailedTradeResponseDto } from './dto/get-trade-response.dto';
import { TradeService } from './trade.service';

@Controller('trades')
export class TradeController {
  constructor(private tradeService: TradeService) {}

  @Post()
  @SerializeOptions({ type: TradeResponseDto })
  async createTrade(
    @Body(new ValidationPipe()) args: CreateTradeDto,
    @Session() session: AuthenticatedSession
  ): Promise<TradeResponseDto> {
    return await this.tradeService.createTrade(args, session.user.id);
  }

  @Delete()
  async cancelOngoingTrades(@Session() session: AuthenticatedSession) {
    return await this.tradeService.cancelOngoingTrades(session.user.id);
  }

  @Get()
  @SerializeOptions({ type: DetailedTradeResponseDto })
  async getActiveTrade(
    @Session() session: AuthenticatedSession
  ): Promise<DetailedTradeResponseDto> {
    return await this.tradeService.getActiveTrade(session.user.id);
  }

  @Get(':tradeId')
  @SerializeOptions({ type: DetailedTradeResponseDto })
  async getUserTrade(
    @Param('tradeId') tradeId: string,
    @Session() session: AuthenticatedSession
  ): Promise<DetailedTradeResponseDto> {
    return await this.tradeService.getUserTrade(tradeId, session.user.id);
  }
}
