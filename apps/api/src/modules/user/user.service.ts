import {
  PROXIED_USER_ID_LOOKUP_ENDPOINT,
  PROXIED_USERNAME_LOOKUP_ENDPOINT,
} from "@api/src/constants/endpoints.constants";
import {
  Prisma,
  SiteBalanceTransactionReason,
  TradeStatus,
  User,
} from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Decimal from "decimal.js";
import { InventoryService } from "../inventory/inventory.service";

@Injectable()
export class UserService {
  private USERS_API_PROXY_HEADERS = {
    hostname: "users.roblox.com",
    proxykey: this.configService.getOrThrow("PROXY_KEY"),
    "x-country": "ca",
  };

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private inventoryService: InventoryService,
  ) {}

  async getRobloxUserByUsername(
    username: string,
  ): Promise<RobloxApi.GetUserResponse> {
    // Have to do double calls because the first endpoint does not return all user details (description, created,  etc.)
    const partialUser = await this.getPartialRobloxUserByUsername(username);
    return this.getRobloxUserByUserId(partialUser.id);
  }

  async getPartialRobloxUserByUsername(
    username: string,
  ): Promise<RobloxApi.MultiGetByUsernameRequest> {
    const response = await fetch(PROXIED_USERNAME_LOOKUP_ENDPOINT, {
      method: "POST",
      headers: this.USERS_API_PROXY_HEADERS,
      body: JSON.stringify({
        usernames: [username],
      }),
    });

    this.checkForUserFetchError(response);

    const result: RobloxApi.SuccessfulMultiApiResponse<RobloxApi.MultiGetByUsernameRequest> =
      await response.json();

    return result.data[0];
  }

  async getRobloxUserByUserId(
    robloxId: number,
  ): Promise<RobloxApi.GetUserResponse> {
    const response = await fetch(PROXIED_USER_ID_LOOKUP_ENDPOINT + robloxId, {
      headers: this.USERS_API_PROXY_HEADERS,
    });

    this.checkForUserFetchError(response);

    return await response.json();
  }

  async getUserByRobloxUsername(
    robloxUsername: User["robloxUsername"],
  ): Promise<User> {
    const user = await this.prisma.user.findFirst({
      where: {
        robloxUsername: {
          equals: robloxUsername,
        },
      },
    });

    if (!user) throw new NotFoundException("User not found");

    return user;
  }

  async incrementUserBalance(
    userId: string,
    siteBalanceDifference: Decimal,
    reason: SiteBalanceTransactionReason = SiteBalanceTransactionReason.ADMIN,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;
    const roundedSiteBalanceDifference = siteBalanceDifference.toDecimalPlaces(
      2,
      Decimal.ROUND_HALF_UP,
    );

    const user = await client.user.update({
      where: {
        id: userId,
      },
      data: {
        siteBalance: {
          increment: roundedSiteBalanceDifference,
        },
      },
    });

    await client.siteBalanceTransaction.create({
      data: {
        userId,
        amount: roundedSiteBalanceDifference,
        startingSiteBalance: user.siteBalance.minus(
          roundedSiteBalanceDifference,
        ),
        endingSiteBalance: user.siteBalance,
        reason,
      },
    });

    return user;
  }

  async incrementUserBalanceByRobloxUsername(
    robloxUsername: User["robloxUsername"],
    siteBalanceDifference: Decimal,
  ) {
    const userId = (await this.getUserByRobloxUsername(robloxUsername)).id;
    return await this.incrementUserBalance(userId, siteBalanceDifference);
  }

  async getUserSiteBalance(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: {
        id: userId,
      },
      select: {
        siteBalance: true,
      },
    });

    return user.siteBalance;
  }

  async userIsBanned(userId: User["id"]) {
    return !!(await this.prisma.ban.findFirst({ where: { userId } }));
  }

  async banUser(robloxUserName: User["robloxUsername"], reason?: string) {
    try {
      const user = await this.getUserByRobloxUsername(robloxUserName);
      return await this.prisma.ban.upsert({
        where: { userId: user.id },
        update: { reason },
        create: {
          user: { connect: { id: user.id } },
          reason,
        },
      });
    } catch {
      throw new BadRequestException("Could not find user");
    }
  }

  async userHasImportedInventory(userId: User["id"]) {
    return !!(await this.prisma.inventoryRequest.findFirst({
      where: { userId, completedAt: { not: null } },
    }));
  }

  async unbanUser(robloxUserName: User["robloxUsername"]) {
    try {
      const user = await this.getUserByRobloxUsername(robloxUserName);
      // Use deleteMany as it does not throw if no records exist, that is won't throw if the user not banned
      await this.prisma.ban.deleteMany({
        where: { userId: user.id },
      });
    } catch {
      throw new BadRequestException("Could not find user");
    }
  }

  async getPublicProfile(username: User["robloxUsername"]) {
    const user = await this.getUserByRobloxUsername(username);
    if (!user.publicProfile)
      throw new ForbiddenException("This profile is private");

    return this.getProfileData(user);
  }

  async getProfileData(user: User) {
    const [inventory, tradeStats, inventoryValueRows] = await Promise.all([
      this.inventoryService.getUserInventory(user.id),
      this.prisma.trade.aggregate({
        _count: true,
        _sum: { userItemsValue: true },
        where: {
          userId: user.id,
          status: {
            in: [TradeStatus.COMPLETED, TradeStatus.PARTIALLY_COMPLETED],
          },
        },
      }),
      this.prisma.$queryRaw<Array<{ total_inventory_value: Decimal | null }>>`
        SELECT SUM(ui.quantity * p.sell_price) AS total_inventory_value
        FROM "user_inventory" ui
        JOIN LATERAL (
          SELECT sell_price
          FROM "price"
          WHERE item_details_id = ui.item_details_id
          ORDER BY created_at DESC
          LIMIT 1
        ) p ON true
        WHERE ui.user_id = ${user.id}
      `,
    ]);

    return {
      ...user,
      totalInventoryValue:
        inventoryValueRows[0]?.total_inventory_value ?? new Decimal(0),
      totalCompletedTrades: tradeStats._count,
      totalValueTraded: tradeStats._sum.userItemsValue ?? new Decimal(0),
      inventory,
    };
  }

  async getOwnProfileData(user: User) {
    const [base, tradeStatusCounts] = await Promise.all([
      this.getProfileData(user),
      this.getTradeStatusCounts(user.id),
    ]);
    return { ...base, tradeStatusCounts };
  }

  private async getTradeStatusCounts(
    userId: User["id"],
  ): Promise<Record<TradeStatus, number>> {
    const groups = await this.prisma.trade.groupBy({
      by: ["status"],
      where: { userId },
      _count: { status: true },
    });
    const counts = Object.fromEntries(
      Object.values(TradeStatus).map((status) => [status, 0]),
    ) as Record<TradeStatus, number>;
    for (const group of groups) {
      counts[group.status] = group._count.status;
    }
    return counts;
  }

  async updatePublicProfile(
    userId: User["id"],
    publicProfile: User["publicProfile"],
  ) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { publicProfile },
    });
    return { publicProfile };
  }

  async getPublicProfileSettings(userId: User["id"]) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { publicProfile: true },
    });
  }

  private checkForUserFetchError(response: Response) {
    if (!response.ok)
      throw new InternalServerErrorException(
        "Could not get user details from Roblox",
      );
  }
}
