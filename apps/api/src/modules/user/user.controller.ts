import { PartialSession } from '@api/src/common/types/session.types';
import { Controller, Get, SerializeOptions, Session } from '@nestjs/common';
import { UserResponseDto } from './dto/user-response.dto';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('balance')
  @SerializeOptions({ type: UserResponseDto })
  getBalance(@Session() session: PartialSession) {
    const balance = this.userService.getUserBalance(session.user.id);
    session.user.siteBalance = balance;
    return session;
  }
}
