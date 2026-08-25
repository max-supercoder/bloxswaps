import {
  InventoryRequest,
  ItemDetails,
  User,
  UserInventory,
} from "@bloxswaps/database";
import { InventoryRequestBotResponseDto } from "@bloxswaps/dto";
import { PrismaService, PubSubService } from "@bloxswaps/nest";
import type { InventoryRequestCompletedMessage } from "@bloxswaps/pubsub";
import {
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  catchError,
  concat,
  defer,
  EMPTY,
  filter,
  from,
  mergeMap,
  Subject,
} from "rxjs";
import { BotService } from "../bot/bot.service";
import { SettingService } from "../setting/setting.service";

@Injectable()
export class InventoryService implements OnModuleInit, OnModuleDestroy {
  private readonly inventoryRequestUpdates =
    new Subject<InventoryRequestCompletedMessage>();
  // Per-user bus consumed by RealtimeService; filtered downstream by userId.
  readonly inventoryRequestUpdates$ =
    this.inventoryRequestUpdates.asObservable();
  private unsubscribeInventoryRequest?: () => Promise<void>;

  constructor(
    private prisma: PrismaService,
    private botService: BotService,
    private pubSub: PubSubService,
    private settingService: SettingService,
  ) {}

  async onModuleInit() {
    this.unsubscribeInventoryRequest = await this.pubSub.subscribe(
      "inventory:request:completed",
      (message) => this.inventoryRequestUpdates.next(message),
    );
  }

  async onModuleDestroy() {
    await this.unsubscribeInventoryRequest?.();
    this.inventoryRequestUpdates.complete();
  }

  /**
   * SSE: stream completion of a user's inventory request.
   * Verifies ownership lazily on subscribe, replays the current state, then
   * emits a final snapshot once the bot marks the request complete.
   */
  getInventoryRequestUpdates(
    requestId: InventoryRequest["id"],
    userId: User["id"],
  ) {
    const fetchRequest = () =>
      from(this.getUserInventoryRequest(requestId, userId));

    const initial$ = defer(fetchRequest);

    const updates$ = this.inventoryRequestUpdates.pipe(
      filter((msg) => msg.requestId === requestId),
      // A transient re-fetch failure skips that event rather than tearing down the stream.
      mergeMap(() => fetchRequest().pipe(catchError(() => EMPTY))),
    );

    return concat(initial$, updates$);
  }

  /**
   * Create an inventory request. These are not time sensitive, so we don't
   * have to manage their lifecycle in the same way we do for trades (as trades
   * take items off the market for other users). Inventory requests may live on indefinitely
   * in an unfufilled state.
   *
   * Gated by the `inventory.requestsEnabled` setting; admins bypass so they can
   * still test the flow while the feature is disabled for users.
   */
  async createInventoryRequest(userId: User["id"], isAdmin: boolean) {
    if (
      !isAdmin &&
      !(await this.settingService.getSetting("inventory.requestsEnabled"))
    )
      throw new ServiceUnavailableException(
        "Inventory requests are currently unavailable. Please try again later.",
      );

    const oldRequest = await this.prisma.inventoryRequest.findFirst({
      where: {
        userId,
        completedAt: null,
      },
    });

    const bot = (await this.botService.getBotsOrderedByLoad()).at(0);
    if (!bot)
      throw new NotFoundException(
        "No bots available to create inventory request",
      );

    if (oldRequest) return new InventoryRequestBotResponseDto(oldRequest, bot);

    const newRequest = await this.prisma.inventoryRequest.create({
      data: {
        user: {
          connect: {
            id: userId,
          },
        },
      },
    });

    return new InventoryRequestBotResponseDto(newRequest, bot);
  }

  /**
   * Get the user's inventory
   */
  async getUserInventory(userId: User["id"]) {
    const userInventories = await this.prisma.userInventory.findMany({
      where: {
        userId,
      },
      include: {
        itemDetails: {
          include: {
            prices: {
              orderBy: {
                createdAt: "desc",
              },
              take: 1,
            },
          },
        },
      },
    });

    return userInventories.map(({ quantity: userQuantity, itemDetails }) => ({
      userQuantity,
      ...itemDetails,
    }));
  }

  /**
   * How many of each given item the user holds in their imported inventory
   */
  async getUserInventoryQuantities(
    userId: User["id"],
    itemDetailsIds: ItemDetails["id"][],
  ): Promise<Map<ItemDetails["id"], UserInventory["quantity"]>> {
    const userInventory = await this.prisma.userInventory.findMany({
      where: { userId, itemDetailsId: { in: itemDetailsIds } },
      select: { itemDetailsId: true, quantity: true },
    });

    return new Map(userInventory.map((i) => [i.itemDetailsId, i.quantity]));
  }

  /**
   * Get the newest inventory unfulfilled inventory request for a user
   */
  async getActiveInventoryRequest(userId: User["id"]) {
    const inventoryRequest = await this.findActiveInventoryRequest(userId);

    const bot = (await this.botService.getBotsOrderedByLoad()).at(0);
    if (!bot)
      throw new NotFoundException("No bots available for inventory request");

    return new InventoryRequestBotResponseDto(inventoryRequest, bot);
  }

  async findActiveInventoryRequest(
    userId: User["id"],
  ): Promise<InventoryRequest> {
    try {
      return await this.prisma.inventoryRequest.findFirstOrThrow({
        where: {
          userId,
          completedAt: null,
        },
        orderBy: {
          createdAt: "desc",
        },
      });
    } catch {
      throw new NotFoundException("Active inventory request does not exist");
    }
  }

  /**
   * Get one of a user's own inventory requests.
   * A user can only access their own inventory requests.
   */
  async getUserInventoryRequest(
    requestId: InventoryRequest["id"],
    userId: User["id"],
  ) {
    try {
      return await this.prisma.inventoryRequest.findUniqueOrThrow({
        where: {
          id: requestId,
          userId,
        },
      });
    } catch {
      throw new NotFoundException("Inventory request not found");
    }
  }
  /**
   * Get the last inventory request that the user fulfilled
   */
  async getLastFulfilledInventoryRequest(userId: User["id"]) {
    return this.prisma.inventoryRequest.findFirst({
      where: { userId, completedAt: { not: null } },
      orderBy: { completedAt: "desc" },
    });
  }
}
