import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { UserModule } from "../user/user.module";
import { PrismaService } from "./prisma.service";

@Global()
@Module({
  imports: [ConfigModule, UserModule],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
