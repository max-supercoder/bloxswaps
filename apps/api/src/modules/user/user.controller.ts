import { AuthenticatedSession } from '@api/src/common/types/session.types';
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  SerializeOptions,
  Session,
  ValidationPipe,
} from '@nestjs/common';
import {
  BanUserRequestDto,
  UnbanUserRequestDto,
  UserBalanceResponseDto,
  UserResponseDto,
} from '@bloxswaps/dto';
import { UserService } from './user.service';
import { Role, User } from '@bloxswaps/database';
import { Roles } from '../auth/role.decorator';
import { IncrementUserBalanceRequestDto } from '@bloxswaps/dto';
import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';

@Controller('user')
export class UserController {
  constructor(private userService: UserService) {}

  @Get('balance')
  @SerializeOptions({ type: UserBalanceResponseDto })
  async getUserBalance(@Session() session: AuthenticatedSession): Promise<UserBalanceResponseDto> {
    return { siteBalance: await this.userService.getUserSiteBalance(session.user.id) };
  }

  @Post('increment-balance')
  @Roles(Role.ADMIN)
  @SerializeOptions({ type: UserBalanceResponseDto })
  async incrementUserBalance(
    @Param('robloxUsername') robloxUsername: User['robloxUsername'],
    @Body(new ValidationPipe())
    args: IncrementUserBalanceRequestDto
  ): Promise<UserResponseDto> {
    return this.userService.incrementUserBalanceByRobloxUsername(
      args.robloxUsername,
      new Decimal(args.siteBalanceIncrement)
    );
  }

  @Post('ban')
  @Roles(Role.ADMIN)
  async banUser(
    @Body(new ValidationPipe())
    args: BanUserRequestDto
  ) {
    await this.userService.banUser(args.robloxUsername, args.reason);
  }

  @Post('unban')
  @Roles(Role.ADMIN)
  async unbanUser(
    @Body(new ValidationPipe())
    args: UnbanUserRequestDto
  ) {
    await this.userService.unbanUser(args.robloxUsername);
  }
}
