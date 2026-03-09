import { type Prisma, TradeRole } from "@bloxswaps/database";
import { Decimal } from "decimal.js";

type TradeItemWithDetails = Prisma.TradeItemGetPayload<{
  include: {
    itemDetails: true;
    price: true;
  };
}>;

interface FraudCheckResult {
  isFraud: boolean;
  reason: string;
  newBalance?: Decimal;
}

/**
 * Performs fraud detection on a trade by checking if it would result in a negative balance
 * @param botTradeItems - The trade items to check
 * @param userSiteBalance - The user's current site balance
 * @returns FraudCheckResult indicating if fraud was detected
 */
export async function performFraudCheck(
  botTradeItems: TradeItemWithDetails[],
  userSiteBalance: Decimal,
): Promise<FraudCheckResult> {
  try {
    // Separate items by trade role
    const userItems = botTradeItems.filter(
      (item) => item.tradeRole === TradeRole.USER,
    );
    const appItems = botTradeItems.filter(
      (item) => item.tradeRole === TradeRole.APP,
    );

    // Calculate the total value of items being given (user gives to us at buy price)
    const userItemsValue = userItems.reduce((total, item) => {
      const buyPrice = new Decimal(item.price.buyPrice);
      const itemValue = buyPrice.times(item.quantity);
      return total.plus(itemValue);
    }, new Decimal(0));

    // Calculate the total value of items being received (we give to user at sell price)
    const appItemsValue = appItems.reduce((total, item) => {
      const sellPrice = new Decimal(item.price.sellPrice);
      const itemValue = sellPrice.times(item.quantity);
      return total.plus(itemValue);
    }, new Decimal(0));

    // Convert user balance to Decimal for consistent arithmetic
    const currentBalance = new Decimal(userSiteBalance.toString());

    // Calculate what the new balance would be after the trade
    const newBalance = currentBalance.plus(userItemsValue).minus(appItemsValue);

    // Check if the trade would result in a negative balance
    if (newBalance.isNegative()) {
      return {
        isFraud: true,
        reason: `Trade would result in negative balance: ${newBalance.toString()}`,
        newBalance,
      };
    }
    return {
      isFraud: false,
      reason: "Trade balance check passed",
      newBalance,
    };
  } catch (error) {
    throw new Error(
      `[FRAUD_CHECK] Error during fraud check: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}
