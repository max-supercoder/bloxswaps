import { User } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";
import { UserService } from "../user/user.service";

@Injectable()
export class TransactionService {
  constructor(
    private prisma: PrismaService,
    private userService: UserService,
  ) {}

  async getUserTransactions(userId: User["id"]) {
    return await this.prisma.siteBalanceTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  async getUserTransactionsByRobloxUserId(robloxUserId: User["robloxUserId"]) {
    // Resolve to the user id first so the site_balance_transaction user_id index is used
    const user = await this.userService.getUserByRobloxUserId(robloxUserId);
    return await this.getUserTransactions(user.id);
  }
}
