import { Role, User } from '@bloxswaps/database';
import { Controller, Get, Param } from '@nestjs/common';
import { Roles } from '../auth/role.decorator';
import { TransactionService } from '../transaction/transaction.service';

@Controller('admin/transactions')
@Roles(Role.ADMIN)
export class TransactionAdminController {
  constructor(private transactionService: TransactionService) {}

  @Get(':robloxUsername')
  async getUserTransactions(@Param('robloxUsername') robloxUsername: User['robloxUsername']) {
    return await this.transactionService.getUserTransactionsByRobloxUsername(robloxUsername);
  }
}
