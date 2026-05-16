import { InventoryRequest, User } from "@bloxswaps/database";
import {
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
} from "@bloxswaps/dto";
import { PrismaService, PubSubService } from "@bloxswaps/nest";
import type { InventoryRequestCompletedMessage } from "@bloxswaps/pubsub";
import {
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { concat, defer, filter, from, map, mergeMap, Subject } from "rxjs";
import { BotService } from "../bot/bot.service";

@Injectable()
export class InventoryService implements OnModuleInit, OnModuleDestroy {
  private readonly inventoryRequestUpdates =
    new Subject<InventoryRequestCompletedMessage>();
  private unsubscribeInventoryRequest?: () => Promise<void>;

  constructor(
    private prisma: PrismaService,
    private botService: BotService,
    private pubSub: PubSubService,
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
      from(this.getUserInventoryRequest(requestId, userId)).pipe(
        map((request) =>
          plainToInstance(InventoryRequestResponseDto, request, {
            excludeExtraneousValues: true,
          }),
        ),
      );

    const initial$ = defer(fetchRequest);

    const updates$ = this.inventoryRequestUpdates.pipe(
      filter((msg) => msg.requestId === requestId),
      mergeMap(fetchRequest),
    );

    return concat(initial$, updates$).pipe(map((data) => ({ data })));
  }

  /**
   * Create an inventory request. These are not time sensitive, so we don't
   * have to manage their lifecycle in the same way we do for trades (as trades
   * take items off the market for other users). Inventory requests may live on indefinitely
   * in an unfufilled state.
   */
  async createInventoryRequest(userId: User["id"]) {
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
   * Get the newest inventory unfulfilled inventory request for a user
   */
  async getActiveInventoryRequest(userId: User["id"]) {
    try {
      // Get the newest request for the user which has not yet been completed
      const inventoryRequest =
        await this.prisma.inventoryRequest.findFirstOrThrow({
          where: {
            userId,
            completedAt: null,
          },
          orderBy: {
            createdAt: "desc", // Not strictly necessary but for safety
          },
        });

      const bot = await this.prisma.bot.findFirstOrThrow();

      return new InventoryRequestBotResponseDto(inventoryRequest, bot);
    } catch (_e) {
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
}
