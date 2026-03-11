import { Module } from "@nestjs/common";
import { UserModule } from "../user/user.module";
import { TransactionController } from "./transaction.controller";
import { TransactionService } from "./transaction.service";

@Module({
  providers: [TransactionService],
  imports: [UserModule],
  exports: [TransactionService],
  controllers: [TransactionController],
})
export class TransactionModule {}
