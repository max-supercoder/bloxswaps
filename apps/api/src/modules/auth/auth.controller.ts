import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Res,
  Session,
  ValidationPipe,
} from '@nestjs/common';
import type { Response } from 'express';
import { PartialSession } from 'src/common/types/session.types';
import { SESSION_COOKIE_NAME } from 'src/constants/auth.constants';
import { AuthService } from './auth.service';
import { SessionResponseDto } from './dto/session-response.dto';
import { UsernameDto } from './dto/username.dto';
import { Public } from './public.decorator';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('passphrase')
  @Public()
  createPassphrase(@Body(new ValidationPipe()) args: UsernameDto) {
    return this.authService.createPassphrase(args);
  }

  @Post('login')
  @Public()
  async login(
    @Body(new ValidationPipe()) args: UsernameDto,
    @Session() session: PartialSession
  ): Promise<SessionResponseDto> {
    // If the user already has a valid session, just return that don't create another.
    if (session.user) return new SessionResponseDto(session);

    // Otherwise, create a new session and return it.
    const user = await this.authService.verifyLogin(args);
    session.user = user;
    session.expires = session.cookie.expires || undefined;
    return new SessionResponseDto(session);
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
  async getSession(@Session() session: PartialSession) {
    // If there's no user in the session, return the empty session
    if (!session.user) {
      return new SessionResponseDto(session);
    }
    
    // Refresh user data from the database to get the latest siteBalance
    const updatedUser = await this.authService.getUserById(session.user.id);
    if (updatedUser) {
      session.user = updatedUser;
    }
    
    const sessionResponse = new SessionResponseDto(session);
    return sessionResponse;
  }
}
