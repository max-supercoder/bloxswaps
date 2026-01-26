import { Role } from '@bloxswaps/database';
import { RobloxUsernameRequestDto, TradeResponseDto } from '@bloxswaps/dto';
import { Body, Controller, Get, SerializeOptions, ValidationPipe } from '@nestjs/common';
import { Roles } from '../auth/role.decorator';
import { TradeService } from '../trade/trade.service';

@Controller('/admin/trades')
@Roles(Role.ADMIN)
export class TradeAdminController {
  constructor(private tradeService: TradeService) {}

  @Get('user')
  @SerializeOptions({ type: TradeResponseDto })
  @Roles(Role.ADMIN, Role.MODERATOR)
  async getUserTradeHistory(
    @Body(new ValidationPipe())
    args: RobloxUsernameRequestDto
  ) {
    return this.tradeService.getUserTradesByRobloxUsername(args.robloxUsername);
  }
}
