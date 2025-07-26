import { TradeStatus } from '@bloxswaps/database';
import { Decimal } from 'decimal.js';
import { sendDiscordNotification } from '../../../bot-management/utils/notify.js';
import { TradeWithAllRelations, tradeService } from '../services/trade.js';
import { FRAUD_CHANNEL_WEBHOOK_URL } from './constants.js';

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
        const giveItems = trade.items.filter(item => item.tradeRole === 'GIVE');
        const receiveItems = trade.items.filter(item => item.tradeRole === 'RECEIVE');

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
            console.error(`[FRAUD_CHECK] FRAUD DETECTED for trade ${trade.id}:`, {
                tradeId: trade.id,
                userId: trade.userId,
                currentBalance: currentBalance.toString(),
                givenItemsValue: givenItemsValue.toString(),
                receivedItemsValue: receivedItemsValue.toString(),
                newBalance: newBalance.toString(),
                reason: 'Negative balance after trade'
            });

            return {
                isFraud: true,
                reason: `Trade would result in negative balance: ${newBalance.toString()}`,
                newBalance
            };
        }

        console.log(`[FRAUD_CHECK] Trade ${trade.id} passed fraud check:`, {
            tradeId: trade.id,
            userId: trade.userId,
            currentBalance: currentBalance.toString(),
            givenItemsValue: givenItemsValue.toString(),
            receivedItemsValue: receivedItemsValue.toString(),
            newBalance: newBalance.toString()
        });

        return {
            isFraud: false,
            reason: 'Trade balance check passed',
            newBalance
        };

    } catch (error) {
        console.error(`[FRAUD_CHECK] Error during fraud check for trade ${trade?.id || 'unknown'}:`, {
            error: error instanceof Error ? error.message : 'Unknown error',
            stack: error instanceof Error ? error.stack : undefined,
            tradeId: trade?.id,
            userId: trade?.userId
        });

        return {
            isFraud: true,
            reason: `Fraud check failed due to error: ${error instanceof Error ? error.message : 'Unknown error'}`
        };
    }
}

/**
 * Handles fraud detection for a trade and cancels it if fraud is detected
 * @param trade - The trade to check
 * @param userId - The user ID for notifications
 * @returns The fraud check result
 */
export async function handleFraudDetection(trade: TradeWithAllRelations, userId: string): Promise<FraudCheckResult> {
    const fraudCheckResult = await performFraudCheck(trade);

    if (fraudCheckResult.isFraud) {
        // Cancel the trade
        await tradeService.updateTradeStatus({
            id: trade.id,
            userId: trade.userId,
            status: TradeStatus.CANCELLED,
            createdAt: trade.createdAt,
            updatedAt: null,
            reason: fraudCheckResult.reason
        });

        // Send Discord notification
        try {
            await sendDiscordNotification(
                `[FRAUD] ${userId} has a trade with a negative balance: ${fraudCheckResult.reason}`, 
                FRAUD_CHANNEL_WEBHOOK_URL
            );
        } catch (error) {
            console.error('FRAUD_NOTIFICATION_ERROR', error);
        }
    }

    return fraudCheckResult;
}
