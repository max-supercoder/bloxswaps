import { AuthenticatedSession } from '@api/src/common/types/session.types';
import {
  Body,
  Controller,
  Get,
  Post,
  SerializeOptions,
  Session,
  ValidationPipe,
} from '@nestjs/common';
import { UserBalanceResponseDto, UserResponseDto } from '@bloxswaps/dto';
import { UserService } from './user.service';
import { Role } from '@bloxswaps/database';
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
    @Body(new ValidationPipe()) args: IncrementUserBalanceRequestDto
  ): Promise<UserResponseDto> {
    return this.userService.incrementUserBalanceByRobloxUsername(
      args.robloxUsername,
      new Decimal(args.siteBalanceIncrement)
    );
  }
}
