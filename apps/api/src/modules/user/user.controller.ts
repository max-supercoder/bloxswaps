import { AuthenticatedSession } from '@api/src/common/types/session.types';
import { Controller, Get, SerializeOptions, Session } from '@nestjs/common';
import { UserBalanceResponseDto } from './dto/user-balance-response.dto';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private userService: UserService) {}

  @SerializeOptions({ type: UserBalanceResponseDto })
  @Get('balance')
  async getUserBalance(@Session() session: AuthenticatedSession): Promise<UserBalanceResponseDto> {
    const siteBalance = await this.userService.getUserSiteBalance(session.user.id);
    return new UserBalanceResponseDto(siteBalance);
  }
}
