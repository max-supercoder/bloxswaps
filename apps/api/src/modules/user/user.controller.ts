import { PartialSession } from '@api/src/common/types/session.types';
import { Controller, Get, Session } from '@nestjs/common';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('balance')
  getBalance(@Session() session: PartialSession) {
    const balance = this.userService.getUserBalance(session.user.id);
    session.user.siteBalance = balance;
    return {
      balance,
    };
  }
}
