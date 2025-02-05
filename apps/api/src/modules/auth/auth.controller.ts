import { Controller, Post } from '@nestjs/common';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('passphrase')
  createPassphrase() {
    return this.authService.createPassphrase();
  }
}
