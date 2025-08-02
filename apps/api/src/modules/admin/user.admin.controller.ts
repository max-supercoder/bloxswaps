import { Role } from '@bloxswaps/database';
import {
  UserBalanceResponseDto,
  IncrementUserBalanceRequestDto,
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
}
