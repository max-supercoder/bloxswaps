import { AuthenticatedSession } from '@api/src/common/types/session.types';
import { TransactionResponseDto } from '@bloxswaps/dto';
import { Controller, Get, SerializeOptions, Session } from '@nestjs/common';
import { TransactionService } from './transaction.service';

@Controller('transactions')
export class TransactionController {
  constructor(private transactionService: TransactionService) {}

  @Get()
  @SerializeOptions({ type: TransactionResponseDto })
  async getUserTransactions(@Session() session: AuthenticatedSession) {
    return await this.transactionService.getUserTransactions(session.user.id);
  }
}
 