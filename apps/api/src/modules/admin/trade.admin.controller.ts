import { Role } from "@bloxswaps/database";
import {
  OffsetPaginatedTradesResponseDto,
  OffsetPaginationQueryDto,
  TradeResponseDto,
} from "@bloxswaps/dto";
import {
  Controller,
  Get,
  Param,
  Query,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { TradeService } from "../trade/trade.service";

@Controller("/admin/trades")
@Roles(Role.ADMIN)
export class TradeAdminController {
  constructor(private tradeService: TradeService) {}

  @Get(":tradeId")
  @SerializeOptions({ type: TradeResponseDto })
  @Roles(Role.ADMIN, Role.MODERATOR)
  async getTrade(@Param("tradeId") tradeId: string) {
    return await this.tradeService.getTrade(tradeId);
  }

  @Get("user/:robloxUsername")
  @SerializeOptions({ type: OffsetPaginatedTradesResponseDto })
  @Roles(Role.ADMIN, Role.MODERATOR)
  async getUserTradeHistory(
    @Param("robloxUsername") robloxUsername: string,
    @Query(new ValidationPipe({ transform: true }))
    pagination: OffsetPaginationQueryDto,
  ) {
    return this.tradeService.getUserTradesByRobloxUsername(
      robloxUsername,
      pagination,
    );
  }
}
