import { Body, Controller, Delete, Get, Param, Post, ValidationPipe } from '@nestjs/common';
import { TradeService } from './trade.service';
import { CreateTradeDto } from './dto/create-trade.dto';
import { Session } from '@nestjs/common';
import { AuthenticatedSession } from 'src/common/types/session.types';
import { TradeResponseDto } from './dto/create-trade-response.dto';
import { Trade } from '@bloxswaps/database';

@Controller('trades')
export class TradeController {
  constructor(private tradeService: TradeService) {}

  @Post()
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

  @Get(':tradeId')
  async getUserTrade(@Param('tradeId') tradeId: string, @Session() session: AuthenticatedSession) {
    return await this.tradeService.getUserTrade(Number(tradeId), session.user.id);
  }
}
