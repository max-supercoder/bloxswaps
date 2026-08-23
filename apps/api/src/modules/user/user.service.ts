import {
  PROXIED_AVATAR_HEADSHOT_ENDPOINT,
  PROXIED_USER_ID_LOOKUP_ENDPOINT,
  PROXIED_USERNAME_LOOKUP_ENDPOINT,
  ROBLOX_HEADSHOT_SIZE,
} from "@api/src/constants/endpoints.constants";
import {
  Ban,
  Prisma,
  SiteBalanceTransactionReason,
  TradeStatus,
  User,
} from "@bloxswaps/database";
import { PrismaService, PubSubService } from "@bloxswaps/nest";
import { BalanceUpdateMessage } from "@bloxswaps/pubsub";
import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Decimal from "decimal.js";
import {
  catchError,
  concat,
  defer,
  EMPTY,
  filter,
  from,
  map,
  mergeMap,
  Observable,
  of,
  Subject,
} from "rxjs";
import { InventoryService } from "../inventory/inventory.service";

@Injectable()
export class UserService implements OnModuleInit, OnModuleDestroy {
  private USERS_API_PROXY_HEADERS = {
    hostname: "users.roblox.com",
    proxykey: this.configService.getOrThrow("PROXY_KEY"),
    "x-country": "ca",
  };
  private THUMBNAILS_API_PROXY_HEADERS = {
    hostname: "thumbnails.roblox.com",
    proxykey: this.configService.getOrThrow("PROXY_KEY"),
    "x-country": "ca",
  };
  private readonly balanceUpdates = new Subject<BalanceUpdateMessage>();
  private unsubscribeBalance?: () => Promise<void>;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private inventoryService: InventoryService,
    private readonly pubSub: PubSubService,
  ) {}

  async onModuleInit() {
    this.unsubscribeBalance = await this.pubSub.subscribe(
      "balance:update",
      (message) => this.balanceUpdates.next(message),
    );
  }

  async onModuleDestroy() {
    await this.unsubscribeBalance?.();
    this.balanceUpdates.complete();
  }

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

  async getUserAvatarUrl(
    robloxUserId: User["robloxUserId"],
  ): Promise<NonNullable<User["avatarUrl"]>> {
    const response = await fetch(
      `${PROXIED_AVATAR_HEADSHOT_ENDPOINT}?userIds=${robloxUserId}&size=${ROBLOX_HEADSHOT_SIZE}&format=Png&isCircular=false`,
      { headers: this.THUMBNAILS_API_PROXY_HEADERS },
    );

    if (!response.ok)
      throw new InternalServerErrorException(
        "Could not get user avatar from Roblox",
      );

    const result: RobloxApi.SuccessfulMultiApiResponse<RobloxApi.AvatarHeadshotEntry> =
      await response.json();
    const imageUrl = result.data[0]?.imageUrl;

    if (!imageUrl)
      throw new InternalServerErrorException(
        "Roblox returned no avatar for the user",
      );

    return imageUrl;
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

  // Identity lookups key on the immutable roblox id — robloxUsername is rewritten whenever the bot
  // refreshes a profile, so a renamed (or reused) name can resolve to the wrong person.
  // Explicit throw rather than findUniqueOrThrow: there is no global Prisma exception filter, so
  // P2025 would surface as a 500. Admin search runs against Roblox, so "no account here" is routine.
  async getUserByRobloxUserId(
    robloxUserId: User["robloxUserId"],
  ): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { robloxUserId } });

    if (!user)
      throw new NotFoundException("No BloxSwaps account for this Roblox user");

    return user;
  }

  async incrementUserBalance(
    userId: User["id"],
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

    // Publish only when we own the write (no external tx) — with a caller tx the
    // commit happens elsewhere, so that caller is responsible for publishing.
    if (!tx)
      await this.pubSub.publish("balance:update", {
        userId,
        siteBalance: user.siteBalance.toString(),
      });

    return user;
  }

  async incrementUserBalanceByRobloxUserId(
    robloxUserId: User["robloxUserId"],
    siteBalanceDifference: Decimal,
  ) {
    const userId = (await this.getUserByRobloxUserId(robloxUserId)).id;
    return await this.incrementUserBalance(userId, siteBalanceDifference);
  }

  async getUserSiteBalance(userId: User["id"]) {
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

  /**
   * SSE stream of a user's balance value. The first emission after subscribe is
   * the current balance from the DB; later emissions come from the pub/sub
   * channel, already filtered to this user (so the userId is dropped here).
   */
  getBalanceUpdates(userId: User["id"]): Observable<Decimal> {
    // defer keeps the DB read tied to subscribe, not method-call time.
    const initial$ = defer(() => from(this.getUserSiteBalance(userId)));

    const updates$ = this.balanceUpdates.pipe(
      filter((msg) => msg.userId === userId),
      // A malformed payload skips that event rather than tearing down the stream.
      mergeMap((msg) =>
        of(msg).pipe(
          map((m) => new Decimal(m.siteBalance)),
          catchError(() => EMPTY),
        ),
      ),
    );

    return concat(initial$, updates$);
  }

  async userIsBanned(userId: User["id"]) {
    return !!(await this.prisma.ban.findFirst({ where: { userId } }));
  }

  async banUser(robloxUserId: User["robloxUserId"], reason?: Ban["reason"]) {
    const user = await this.getUserByRobloxUserId(robloxUserId);
    return this.prisma.ban.upsert({
      where: { userId: user.id },
      update: { reason },
      create: {
        user: { connect: { id: user.id } },
        reason,
      },
    });
  }

  async userHasImportedInventory(userId: User["id"]) {
    return !!(await this.prisma.inventoryRequest.findFirst({
      where: { userId, completedAt: { not: null } },
    }));
  }

  async unbanUser(robloxUserId: User["robloxUserId"]) {
    const user = await this.getUserByRobloxUserId(robloxUserId);
    // Use deleteMany as it does not throw if no records exist, that is won't throw if the user not banned
    await this.prisma.ban.deleteMany({
      where: { userId: user.id },
    });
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

  async getOwnProfileData(userId: User["id"]) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found");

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
