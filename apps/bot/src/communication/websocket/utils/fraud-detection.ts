import { Decimal } from 'decimal.js';
import { TradeWithAllRelations } from '../../services/trade.js';

export interface FraudCheckResult {
  isFraud: boolean;
  reason: string;
  newBalance?: Decimal;
}

/**
 * Performs fraud detection on a trade by checking if it would result in a negative balance
 * @param trade - The trade data to check
 * @returns FraudCheckResult indicating if fraud was detected
 */
export async function performFraudCheck(trade: TradeWithAllRelations): Promise<FraudCheckResult> {
  try {
    // Separate items by trade role
    const giveItems = trade.botTrades
      .flatMap((bt) => bt.items)
      .filter((item) => item.tradeRole === 'APP');
    const receiveItems = trade.botTrades
      .flatMap((bt) => bt.items)
      .filter((item) => item.tradeRole === 'USER');

    // Calculate the total value of items being given (user gives to us at buy price)
    const givenItemsValue = giveItems.reduce((total, item) => {
      const buyPrice = new Decimal(item.price.buyPrice);
      const itemValue = buyPrice.times(item.quantity);
      return total.plus(itemValue);
    }, new Decimal(0));

    // Calculate the total value of items being received (we give to user at sell price)
    const receivedItemsValue = receiveItems.reduce((total, item) => {
      const sellPrice = new Decimal(item.price.sellPrice);
      const itemValue = sellPrice.times(item.quantity);
      return total.plus(itemValue);
    }, new Decimal(0));

    // Convert user balance to Decimal for consistent arithmetic
    const currentBalance = new Decimal(trade.user.siteBalance.toString());

    // Calculate what the new balance would be after the trade
    const newBalance = currentBalance.plus(givenItemsValue).minus(receivedItemsValue);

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
      reason: 'Trade balance check passed',
      newBalance,
    };
  } catch (error) {
    console.error(`[FRAUD_CHECK] Error during fraud check for trade ${trade?.id || 'unknown'}:`, {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      tradeId: trade?.id,
      userId: trade?.userId,
    });

    return {
      isFraud: true,
      reason: `Fraud check failed due to error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}
