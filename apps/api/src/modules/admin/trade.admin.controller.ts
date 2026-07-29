import { Role, Trade, User } from "@bloxswaps/database";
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
  async getTrade(@Param("tradeId") tradeId: Trade["id"]) {
    return await this.tradeService.getTrade(tradeId);
  }

  @Get("user/:robloxUserId")
  @SerializeOptions({ type: OffsetPaginatedTradesResponseDto })
  @Roles(Role.ADMIN, Role.MODERATOR)
  async getUserTradeHistory(
    @Param("robloxUserId") robloxUserId: User["robloxUserId"],
    @Query(new ValidationPipe({ transform: true }))
    pagination: OffsetPaginationQueryDto,
  ) {
    return this.tradeService.getUserTradesByRobloxUserId(
      robloxUserId,
      pagination,
    );
  }
}
