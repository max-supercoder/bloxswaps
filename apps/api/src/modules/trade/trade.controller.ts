import { Body, Controller, Post } from '@nestjs/common';
import { TradeService } from './trade.service';
import { CreateTradeDto } from './dto/create-trade.dto';

@Controller('trades')
export class TradeController {
  constructor(private tradeService: TradeService) {}

  @Post()
  createTrade(@Body() createTradeDto: CreateTradeDto) {
    this.tradeService.createTrade(createTradeDto);
  }
}
