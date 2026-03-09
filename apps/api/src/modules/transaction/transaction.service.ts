import { User } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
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

  async getUserTransactionsByRobloxUsername(
    robloxUsername: User["robloxUsername"],
  ) {
    // First search for user by username so that we can use user id index on site balance transaction table
    const user = await this.userService.getUserByRobloxUsername(robloxUsername);
    return await this.getUserTransactions(user.id);
  }
}
