import { Role } from '@bloxswaps/database';
import {
  BanUserRequestDto,
  IncrementUserBalanceRequestDto,
  RobloxUsernameRequestDto,
  UserBalanceResponseDto,
  UserResponseDto,
} from '@bloxswaps/dto';
import { Body, Controller, Post, SerializeOptions, ValidationPipe } from '@nestjs/common';
import Decimal from 'decimal.js';
import { Roles } from '../auth/role.decorator';
import { UserService } from '../user/user.service';

@Controller('/admin/user')
@Roles(Role.ADMIN)
export class UserAdminController {
  constructor(private userService: UserService) {}

  @Post('increment-balance')
  @SerializeOptions({ type: UserBalanceResponseDto })
  async incrementUserBalance(
    @Body(new ValidationPipe()) args: IncrementUserBalanceRequestDto
  ): Promise<UserResponseDto> {
    return this.userService.incrementUserBalanceByRobloxUsername(
      args.robloxUsername,
      new Decimal(args.siteBalanceIncrement)
    );
  }

  @Post('ban')
  @Roles(Role.ADMIN, Role.MODERATOR)
  async banUser(
    @Body(new ValidationPipe())
    args: BanUserRequestDto
  ) {
    await this.userService.banUser(args.robloxUsername, args.reason);
  }

  @Post('unban')
  @Roles(Role.ADMIN, Role.MODERATOR)
  async unbanUser(
    @Body(new ValidationPipe())
    args: RobloxUsernameRequestDto
  ) {
    await this.userService.unbanUser(args.robloxUsername);
  }
}
