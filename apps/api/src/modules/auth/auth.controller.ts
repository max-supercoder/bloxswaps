import {
  Body,
  Controller,
  Post,
  Session,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsernameDto } from './dto/username.dto';
import { Request } from 'express';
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
    @Session() session: Request['session']
  ) {
    // If the user already has a valid session, just return that don't create another.
    if (session.user) return session;

    // Otherwise, create a new session and return it.
    const user = await this.authService.verifyLogin(args);
    session.user = user;
    session.expires = session.cookie.expires!;
    return session;
  }
}
