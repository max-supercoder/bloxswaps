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
import { UserBalanceResponseDto, UserResponseDto } from '@bloxswaps/dto';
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

  @Post(':robloxUsername/increment-balance')
  @Roles(Role.ADMIN)
  @SerializeOptions({ type: UserBalanceResponseDto })
  async incrementUserBalance(
    @Param('robloxUsername') robloxUsername: User['robloxUsername'],
    @Body(new ValidationPipe())
    args: IncrementUserBalanceRequestDto
  ): Promise<UserResponseDto> {
    return this.userService.incrementUserBalanceByRobloxUsername(
      robloxUsername,
      new Decimal(args.siteBalanceIncrement)
    );
  }

  @Post(':robloxUsername/ban')
  @Roles(Role.ADMIN)
  async banUser(@Param('robloxUsername') robloxUsername: User['robloxUsername']) {
    await this.userService.banUser(robloxUsername);
  }

  @Post(':robloxUsername/unban')
  @Roles(Role.ADMIN)
  async unbanUser(@Param('robloxUsername') robloxUsername: User['robloxUsername']) {
    await this.userService.unbanUser(robloxUsername);
  }
}
