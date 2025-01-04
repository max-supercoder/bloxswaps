import { AuthModule } from '@api/src/auth/auth.module';
import { JWTRModule } from '@api/src/jwtr/jwtr.module';
import { PrismaModule } from '@api/src/prisma/prisma.module';
import { PrismaService } from '@api/src/prisma/prisma.service';
import { UserRouter } from '@api/src/user/user.router';
import { forwardRef, Module } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [JWTRModule, PrismaModule, forwardRef(() => AuthModule), JwtModule],
  providers: [PrismaService, JwtService, UserService, UserRouter],
  exports: [UserService, UserRouter],
  controllers: [UserController],
})
export class UserModule {}
