import { Body, Controller, Post, Session, ValidationPipe } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsernameDto } from './dto/username.dto';
import { Request } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('passphrase')
  createPassphrase(@Body(new ValidationPipe()) args: UsernameDto) {
    return this.authService.createPassphrase(args);
  }

  @Post('login')
  login(@Body(new ValidationPipe()) args: UsernameDto, @Session() session: Request['session']) {
    return this.authService.login(args);
  }
}
