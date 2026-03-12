import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { InventoryModule } from "../inventory/inventory.module";
import { AccountController } from "./account.controller";
import { UserController } from "./user.controller";
import { UserService } from "./user.service";
@Module({
  imports: [ConfigModule, InventoryModule],
  providers: [UserService],
  exports: [UserService],
  controllers: [AccountController, UserController],
})
export class UserModule {}
