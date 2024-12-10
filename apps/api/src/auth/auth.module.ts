import { forwardRef, Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { UserModule } from '@api/src/user/user.module';
import { LocalJwtService } from '@api/src/jwtr/jwt.service';
import { JWTRModule } from '@api/src/jwtr/jwtr.module';

@Module({
  imports: [JWTRModule, JwtModule, forwardRef(() => UserModule)],
  providers: [AuthService, JwtService],
  controllers: [AuthController],
  exports: [AuthService]

})
export class AuthModule { }
