import { Role, User } from "@bloxswaps/database";
import { TransactionResponseDto } from "@bloxswaps/dto";
import { Controller, Get, Param, SerializeOptions } from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { TransactionService } from "../transaction/transaction.service";

@Controller("admin/transactions")
@Roles(Role.ADMIN)
export class TransactionAdminController {
  constructor(private transactionService: TransactionService) {}

  @Get("user/:robloxUsername")
  @SerializeOptions({ type: TransactionResponseDto })
  @Roles(Role.ADMIN, Role.MODERATOR)
  async getUserTransactions(
    @Param("robloxUsername") robloxUsername: User["robloxUsername"],
  ) {
    return await this.transactionService.getUserTransactionsByRobloxUsername(
      robloxUsername,
    );
  }
}
