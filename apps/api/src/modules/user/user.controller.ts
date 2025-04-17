import { AuthenticatedSession } from '@api/src/common/types/session.types';
import { Controller, Get, SerializeOptions, Session } from '@nestjs/common';
import { UserBalanceResponseDto } from '@bloxswaps/dto';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private userService: UserService) {}

  @Get('balance')
  @SerializeOptions({ type: UserBalanceResponseDto })
  async getUserBalance(@Session() session: AuthenticatedSession): Promise<UserBalanceResponseDto> {
    return { siteBalance: await this.userService.getUserSiteBalance(session.user.id) };
  }
}
