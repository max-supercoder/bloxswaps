import { Role } from "@bloxswaps/database";
import {
  BanUserRequestDto,
  IncrementUserBalanceRequestDto,
  UserBalanceResponseDto,
  UserResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import Decimal from "decimal.js";
import { Roles } from "../auth/role.decorator";
import { TradeService } from "../trade/trade.service";
import { UserService } from "../user/user.service";

@Controller("/admin/users")
@Roles(Role.ADMIN)
export class UserAdminController {
  constructor(
    private userService: UserService,
    private tradeService: TradeService,
  ) {}

  @Get(":robloxUsername/balance")
  @Roles(Role.ADMIN, Role.MODERATOR)
  @SerializeOptions({ type: UserBalanceResponseDto })
  async getUserSiteBalance(@Param("robloxUsername") robloxUsername: string) {
    return await this.userService.getUserByRobloxUsername(robloxUsername);
  }

  @Patch(":robloxUsername/increment-balance")
  @SerializeOptions({ type: UserBalanceResponseDto })
  async incrementUserBalance(
    @Param("robloxUsername") robloxUsername: string,
    @Body(new ValidationPipe()) args: IncrementUserBalanceRequestDto,
  ): Promise<UserResponseDto> {
    return await this.userService.incrementUserBalanceByRobloxUsername(
      robloxUsername,
      new Decimal(args.siteBalanceIncrement),
    );
  }

  @Post(":robloxUsername/ban")
  @Roles(Role.ADMIN, Role.MODERATOR)
  async banUser(
    @Param("robloxUsername") robloxUsername: string,
    @Body(new ValidationPipe()) args: BanUserRequestDto,
  ) {
    const ban = await this.userService.banUser(robloxUsername, args.reason);
    await this.tradeService.cancelTradesForBannedUser(ban.userId);
  }

  @Post(":robloxUsername/unban")
  @Roles(Role.ADMIN, Role.MODERATOR)
  async unbanUser(@Param("robloxUsername") robloxUsername: string) {
    await this.userService.unbanUser(robloxUsername);
  }
}
