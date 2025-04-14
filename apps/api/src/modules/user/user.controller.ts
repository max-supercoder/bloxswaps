import { AuthenticatedSession } from '@api/src/common/types/session.types';
import { Controller, Get, SerializeOptions, Session } from '@nestjs/common';
import { UserBalanceDto } from './dto/user-balance.dto';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private userService: UserService) {}

  @SerializeOptions({ type: UserBalanceDto })
  @Get('balance')
  async getUserBalance(@Session() session: AuthenticatedSession): Promise<UserBalanceDto> {
    const balance = await this.userService.getUserSiteBalance(session.user.id);
    return new UserBalanceDto(balance);
  }
}
