import { JWTRModule } from '@api/src/jwtr/jwtr.module';
import { UserModule } from '@api/src/user/user.module';
import { forwardRef, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RobloxStrategy } from './strategy/roblox.strategy';

@Module({
  imports: [
    PassportModule.register({ session: true }),
    JWTRModule,
    JwtModule.register({
      secret: process.env.JWT_ACCESS_TOKEN_SECRET,
      signOptions: { expiresIn: '60m' },
    }),
    forwardRef(() => UserModule),
  ],
  providers: [AuthService, RobloxStrategy],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
