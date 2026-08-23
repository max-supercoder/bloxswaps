import type { AuthenticatedUser } from "@api/src/modules/auth/auth.types";
import { CurrentUser } from "@api/src/modules/auth/current-user.decorator";
import { TransactionResponseDto } from "@bloxswaps/dto";
import { Controller, Get, SerializeOptions } from "@nestjs/common";
import { TransactionService } from "./transaction.service";

@Controller("transactions")
export class TransactionController {
  constructor(private transactionService: TransactionService) {}

  @Get()
  @SerializeOptions({ type: TransactionResponseDto })
  async getUserTransactions(@CurrentUser() user: AuthenticatedUser) {
    return await this.transactionService.getUserTransactions(user.id);
  }
}
