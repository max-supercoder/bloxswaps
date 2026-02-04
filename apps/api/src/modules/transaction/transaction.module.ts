import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { TransactionService } from './transaction.service';

@Module({
  providers: [TransactionService],
  imports: [UserModule],
  exports: [TransactionService],
})
export class TransactionModule {}
