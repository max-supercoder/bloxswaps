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
import { AuthenticatedSession } from 'src/common/types/session.types';
import { TradeResponseDto } from './dto/create-trade-response.dto';
import { CreateTradeDto } from './dto/create-trade.dto';
import { TradeService } from './trade.service';

@Controller('trades')
export class TradeController {
  constructor(private tradeService: TradeService) {}

  @Post()
  @SerializeOptions({ type: TradeResponseDto })
  async createTrade(
    @Body(new ValidationPipe()) args: CreateTradeDto,
    @Session() session: AuthenticatedSession
  ) {
    return await this.tradeService.createTrade(args, session.user.id);
  }

  @Delete()
  async cancelOngoingTrades(@Session() session: AuthenticatedSession) {
    return await this.tradeService.cancelOngoingTrades(session.user.id);
  }

  @Get()
  async getActiveTrade(@Session() session: AuthenticatedSession) {
    const trade = await this.tradeService.getActiveTrade(session.user.id);
    if (!trade) {
      return null;
    }
    
    // Get a bot for the trade
    const bot = await this.tradeService.getBotForTrade();
    
    return {
      trade,
      bot: {
        name: bot.name,
        id: bot.id,
        linkCode: bot.linkCode
      }
    };
  }
  
  @Get(':tradeId')
  async getUserTrade(@Param('tradeId') tradeId: string, @Session() session: AuthenticatedSession) {
    const trade = await this.tradeService.getUserTrade(Number(tradeId), session.user.id);
    if (!trade) {
      return null;
    }
    
    // Get a bot for the trade
    const bot = await this.tradeService.getBotForTrade();
    
    return {
      trade: {
        ...trade,
        items: trade.items.map((item) => ({
          ...item,
          itemDetails: {
            ...item.itemDetails,
            prices: item.itemDetails.prices.map((price) => ({
              ...price,
              buyPrice: price.buyPrice.toNumber(),
              sellPrice: price.sellPrice.toNumber(),
            })),
          },
        })),
      },
      bot: {
        id: bot.id,
        linkCode: bot.linkCode
      }
    };
  }
}


