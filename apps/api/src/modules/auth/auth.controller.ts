import { PartialSession } from '@api/src/common/types/session.types';
import { SESSION_COOKIE_NAME } from '@api/src/constants/auth.constants';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Res,
  SerializeOptions,
  Session,
  ValidationPipe,
} from '@nestjs/common';
import type { Response } from 'express';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { SessionResponseDto } from './dto/session-response.dto';
import { UsernameDto } from './dto/username.dto';
import { Public } from './public.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private userService: UserService
  ) {}

  @Post('passphrase')
  @Public()
  createPassphrase(@Body(new ValidationPipe()) args: UsernameDto) {
    return this.authService.createPassphrase(args);
  }

  @Post('login')
  @Public()
  @SerializeOptions({ type: SessionResponseDto })
  async login(@Body(new ValidationPipe()) args: UsernameDto, @Session() session: PartialSession) {
    // If the user already has a valid session, just return that don't create another.
    if (session.user) return session;

    // Otherwise, create a new session and return it.
    const user = await this.authService.verifyLogin(args);
    session.user = user;
    session.expires = session.cookie.expires || undefined;
    return session;
  }

  @Post('logout')
  async logout(@Res({ passthrough: true }) response: Response, @Session() session: PartialSession) {
    await new Promise<void>((resolve, reject) => {
      session.destroy((err) => {
        if (err) reject(new BadRequestException('Logout failed'));
        else {
          response.clearCookie(SESSION_COOKIE_NAME);
          resolve();
        }
      });
    });
  }

  @Get('session')
  @SerializeOptions({ type: SessionResponseDto })
  async getSession(@Session() session: PartialSession) {
    if (session.user) {
      // Fetch the latest balance
      const currentBalance = await this.userService.getUserBalance(session.user.id);

      // Update the session with the latest balance
      session.user.siteBalance = currentBalance;
    }
    return session;
  }
}
