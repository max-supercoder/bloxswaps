import { forwardRef, Module } from '@nestjs/common';
import { UserService } from './user.service';
import { PrismaModule } from '@api/src/prisma/prisma.module';
import { PrismaService } from '@api/src/prisma/prisma.service';
import { AuthModule } from '@api/src/auth/auth.module';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { UserController } from './user.controller';
import { JWTRModule } from '@api/src/jwtr/jwtr.module';
import { UserRouter } from '@api/src/user/rpc/user.router';
import { TrpcService } from '@api/src/trpc/trpc.service';

@Module({
  imports: [JWTRModule, PrismaModule, forwardRef(() => AuthModule), JwtModule],
  providers: [PrismaService, JwtService, TrpcService, UserService, UserRouter],
  exports: [UserService, UserRouter],
  controllers: [UserController]

})
export class UserModule { }
