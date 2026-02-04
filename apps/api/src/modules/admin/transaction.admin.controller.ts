import { User } from '@bloxswaps/database';
import { Controller, Get, Param } from '@nestjs/common';
import { TransactionService } from '../transaction/transaction.service';

@Controller('admin/transactions')
export class TransactionAdminController {
  constructor(private transactionService: TransactionService) {}

  @Get(':robloxUsername')
  async getUserTransactions(@Param('robloxUsername') robloxUsername: User['robloxUsername']) {
    return await this.transactionService.getUserTransactionsByRobloxUsername(robloxUsername);
  }
}
