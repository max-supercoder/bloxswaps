import { Body, Controller, Post, ValidationPipe } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreatePassphraseDto } from './dto/create-passphrase.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('passphrase')
  createPassphrase(@Body(new ValidationPipe()) args: CreatePassphraseDto) {
    return this.authService.createPassphrase(args);
  }
}
