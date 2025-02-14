import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Session,
  ValidationPipe,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsernameDto } from './dto/username.dto';
import { Request } from 'express';
import { Public } from './public.decorator';
import { SessionResponseDto } from './dto/session-response.dto';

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
    @Session() session: Request['session']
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
  logout(@Session() session: Request['session']) {
    session.destroy(() => {
      throw new BadRequestException();
    });
  }

  @Get('session')
  getSession(@Session() session: Request['session']) {
    return new SessionResponseDto(session);
  }
}
