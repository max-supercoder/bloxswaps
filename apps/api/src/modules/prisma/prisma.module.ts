import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaService } from './prisma.service';
import { UserModule } from '../user/user.module';

@Global()
@Module({
  imports: [ConfigModule, UserModule],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
