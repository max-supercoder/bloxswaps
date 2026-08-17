import { Role, User } from "@bloxswaps/database";
import {
  BanUserRequestDto,
  IncrementUserBalanceRequestDto,
  UserBalanceResponseDto,
  UserProfileResponseDto,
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

  @Get(":robloxUserId/balance")
  @Roles(Role.ADMIN, Role.MODERATOR)
  @SerializeOptions({ type: UserBalanceResponseDto })
  async getUserSiteBalance(
    @Param("robloxUserId") robloxUserId: User["robloxUserId"],
  ) {
    return await this.userService.getUserByRobloxUserId(robloxUserId);
  }

  @Get(":robloxUserId/profile")
  @Roles(Role.ADMIN, Role.MODERATOR)
  @SerializeOptions({ type: UserProfileResponseDto })
  async getUserProfile(
    @Param("robloxUserId") robloxUserId: User["robloxUserId"],
  ) {
    const user = await this.userService.getUserByRobloxUserId(robloxUserId);
    return await this.userService.getProfileData(user);
  }

  @Patch(":robloxUserId/increment-balance")
  @SerializeOptions({ type: UserBalanceResponseDto })
  async incrementUserBalance(
    @Param("robloxUserId") robloxUserId: User["robloxUserId"],
    @Body(new ValidationPipe()) args: IncrementUserBalanceRequestDto,
  ) {
    return await this.userService.incrementUserBalanceByRobloxUserId(
      robloxUserId,
      new Decimal(args.siteBalanceIncrement),
    );
  }

  @Post(":robloxUserId/ban")
  @Roles(Role.ADMIN, Role.MODERATOR)
  async banUser(
    @Param("robloxUserId") robloxUserId: User["robloxUserId"],
    @Body(new ValidationPipe()) args: BanUserRequestDto,
  ) {
    const ban = await this.userService.banUser(robloxUserId, args.reason);
    await this.tradeService.cancelTradesForBannedUser(ban.userId);
  }

  @Post(":robloxUserId/unban")
  @Roles(Role.ADMIN, Role.MODERATOR)
  async unbanUser(@Param("robloxUserId") robloxUserId: User["robloxUserId"]) {
    await this.userService.unbanUser(robloxUserId);
  }
}
