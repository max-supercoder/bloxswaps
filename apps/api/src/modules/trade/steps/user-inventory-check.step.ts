import { TradeRole, User } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { BadRequestException, Injectable } from "@nestjs/common";
import Decimal from "decimal.js";
import { UserService } from "../../user/user.service";
import { INVENTORY_VERIFY_THRESHOLD } from "../trade.constants";
import { TradeStep } from "../trade.step";
import { EnrichedTradeInput, TradeStepContext } from "../trade.types";

@Injectable()
export class UserInventoryCheckStep extends TradeStep<
  EnrichedTradeInput,
  EnrichedTradeInput
> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userService: UserService,
  ) {
    super();
  }

  async execute(
    input: EnrichedTradeInput,
    { session }: TradeStepContext,
  ): Promise<EnrichedTradeInput> {
    if (
      input.values.appItemsValue.lessThan(
        Decimal(INVENTORY_VERIFY_THRESHOLD),
      ) ||
      input.values.userItemsValue.greaterThan(
        Decimal(INVENTORY_VERIFY_THRESHOLD),
      )
    )
      return input;

    if (!(await this.userService.userHasImportedInventory(session.user.id)))
      throw new BadRequestException(
        "Import your inventory first to continue with this trade",
      );

    const shortfalls = await this.getInventoryShortfalls(
      input.items,
      session.user.id,
    );
    if (shortfalls.length) throw new BadRequestException(shortfalls);

    return input;
  }

  private async getInventoryShortfalls(
    items: EnrichedTradeInput["items"],
    userId: User["id"],
  ): Promise<string[]> {
    const userItems = items.filter((item) => item.tradeRole === TradeRole.USER);
    const userInventory = await this.prisma.userInventory.findMany({
      where: {
        userId,
        itemDetailsId: { in: userItems.map((i) => i.itemDetailsId) },
      },
      select: { itemDetailsId: true, quantity: true },
    });
    const owned = new Map(
      userInventory.map((i) => [i.itemDetailsId, i.quantity]),
    );

    const shortfalls: string[] = [];
    for (const { itemDetailsId, quantity, itemDetails } of userItems) {
      const have = owned.get(itemDetailsId) ?? 0;
      if (have < quantity)
        shortfalls.push(
          `Your imported inventory shows ${have} ${itemDetails.displayName} (${itemDetails.type}) - this trade needs ${quantity}.`,
        );
    }
    return shortfalls;
  }
}
