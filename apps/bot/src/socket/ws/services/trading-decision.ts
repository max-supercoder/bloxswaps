import { TradeRole, TradeStatus } from '@bloxswaps/database';
import { Decimal } from 'decimal.js';
import { inventoryService } from './inventory.js';
import { tradeService } from './trade.js';
import { userService } from './user.js';

export interface TradingDecision {
  action: 'ACCEPT' | 'DECLINE' | 'WAIT' | 'CANCEL';
  reason: string;
  message?: string;
  data?: any;
}

export interface TradeValidationResult {
  isValid: boolean;
  missingItems?: Array<{
    name: string;
    required: number;
    available: number;
    shortfall: number;
    category: string;
  }>;
  extraItems?: string[];
  reason?: string;
}

export interface UserValidationResult {
  canTrade: boolean;
  reason?: string;
  level?: number;
  prestige?: number;
}

export interface GameData {
  userLevel?: number;
  userPrestige?: number;
  userInventory?: { [key: string]: { quantity: number } };
  botInventory?: { [key: string]: { quantity: number } };
}

interface ActualItems {
  name: string;
  quantity: number;
  category: string;
}

export class TradingDecisionService {
  private static instance: TradingDecisionService;

  public static getInstance(): TradingDecisionService {
    if (!TradingDecisionService.instance) {
      TradingDecisionService.instance = new TradingDecisionService();
    }
    return TradingDecisionService.instance;
  }

  /**
   * Validate if a user can trade based on level and prestige requirements
   * Uses game data fetched by the bot for real-time validation
   */
  async validateUserEligibility(
    userId: string,
    gameData?: GameData
  ): Promise<UserValidationResult> {
    try {
      const user = await userService.getUser(userId);

      // Check if user exists
      if (!user) {
        return {
          canTrade: false,
          reason: 'User not found',
        };
      }

      // Use game data if provided, otherwise fall back to database
      const level = gameData?.userLevel || 0;
      const prestige = gameData?.userPrestige || 0;

      // MM2 requirements: Level 10+ and Prestige 1+
      if (level < 10 && prestige === 0) {
        return {
          canTrade: false,
          reason: 'Level requirement not met',
          level,
          prestige,
        };
      }

      return {
        canTrade: true,
        level,
        prestige,
      };
    } catch (error) {
      console.error('Error validating user eligibility:', error);
      return {
        canTrade: false,
        reason: 'Validation error',
      };
    }
  }

  /**
   * Validate if bot has all required items for a trade
   * Uses game data fetched by the bot for real-time validation
   */
  async validateBotInventory(
    tradeId: string,
    botId: string,
    gameData?: GameData
  ): Promise<TradeValidationResult> {
    try {
      const trade = await tradeService.getTradeById(tradeId);
      if (!trade) {
        return {
          isValid: false,
          reason: 'Trade not found',
        };
      }

      // Get items the bot needs to give
      const botItemsToGive = trade.items.filter((item) => item.tradeRole === TradeRole.RECEIVE);

      if (botItemsToGive.length === 0) {
        return { isValid: true };
      }

      // Use game data if provided, otherwise fall back to database
      const botInventory =
        gameData?.botInventory || (await inventoryService.getBotInventory(botId));
      if (!botInventory) {
        return {
          isValid: false,
          reason: 'Unable to fetch bot inventory',
        };
      }

      const missingItems: Array<{
        name: string;
        required: number;
        available: number;
        shortfall: number;
        category: string;
      }> = [];

      // Check each required item
      for (const tradeItem of botItemsToGive) {
        const itemName = tradeItem.itemDetails.inGameName;
        const requiredQuantity = tradeItem.quantity;
        const availableQuantity = botInventory[itemName]?.quantity || 0;

        if (availableQuantity < requiredQuantity) {
          missingItems.push({
            name: itemName,
            required: requiredQuantity,
            available: availableQuantity,
            shortfall: requiredQuantity - availableQuantity,
            category: 'Weapons',
          });
        }
      }

      return {
        isValid: missingItems.length === 0,
        missingItems: missingItems.length > 0 ? missingItems : undefined,
        reason: missingItems.length === 0 ? undefined : 'Bot missing required items',
      };
    } catch (error) {
      console.error('Error validating bot inventory:', error);
      return {
        isValid: false,
        reason: 'Validation error',
      };
    }
  }

  /**
   * Validate if user has all required items for a trade
   * Uses game data fetched by the bot for real-time validation
   */
  async validateUserInventory(
    tradeId: string,
    userId: string,
    gameData?: GameData
  ): Promise<TradeValidationResult> {
    try {
      const trade = await tradeService.getTradeById(tradeId);
      if (!trade) {
        return {
          isValid: false,
          reason: 'Trade not found',
        };
      }

      // Get items the user needs to give
      const userItemsToGive = trade.items.filter((item) => item.tradeRole === TradeRole.GIVE);

      if (userItemsToGive.length === 0) {
        return { isValid: true };
      }

      // Use game data if provided, otherwise fall back to database
      const userInventory =
        gameData?.userInventory || (await inventoryService.getUserInventory(userId));
      if (!userInventory) {
        return {
          isValid: false,
          reason: 'Unable to fetch user inventory',
        };
      }

      const missingItems: Array<{
        name: string;
        required: number;
        available: number;
        shortfall: number;
        category: string;
      }> = [];

      // Check each required item
      for (const tradeItem of userItemsToGive) {
        const itemName = tradeItem.itemDetails.inGameName;
        const requiredQuantity = tradeItem.quantity;
        const availableQuantity = userInventory[itemName]?.quantity || 0;

        if (availableQuantity < requiredQuantity) {
          missingItems.push({
            name: itemName,
            required: requiredQuantity,
            available: availableQuantity,
            shortfall: requiredQuantity - availableQuantity,
            category: 'Weapons',
          });
        }
      }

      return {
        isValid: missingItems.length === 0,
        missingItems: missingItems.length > 0 ? missingItems : undefined,
        reason: missingItems.length === 0 ? undefined : 'User missing required items',
      };
    } catch (error) {
      console.error('Error validating user inventory:', error);
      return {
        isValid: false,
        reason: 'Validation error',
      };
    }
  }

  /**
   * Validate trade items match expected items
   */
  async validateTradeItems(
    tradeId: string,
    actualItems: Array<{
      name: string;
      quantity: number;
      category: string;
    }>,
    expectedItems: any
  ): Promise<TradeValidationResult> {
    try {
      const trade = await tradeService.getTradeById(tradeId);
      if (!trade) {
        return {
          isValid: false,
          reason: 'Trade not found',
        };
      }

      // Normalize item names (remove _X_ variants)
      const normalizeItemName = (name: string) => name.replace(/_X_/g, '_');

      // Build expected items lookup
      const expectedLookup: { [key: string]: number } = {};
      let expectedCount = 0;

      for (const category in expectedItems) {
        if (expectedItems[category] && typeof expectedItems[category] === 'object') {
          for (const itemName in expectedItems[category]) {
            const normalizedName = normalizeItemName(itemName);
            const key = `${category}:${normalizedName}`;
            expectedLookup[key] = expectedItems[category][itemName];
            expectedCount++;
          }
        }
      }

      // If no items expected, check that user didn't add anything
      if (expectedCount === 0) {
        const hasExtraItems = actualItems.length > 0;
        return {
          isValid: !hasExtraItems,
          extraItems: hasExtraItems ? actualItems.map((item) => item.name) : undefined,
          reason: hasExtraItems ? 'User added items when none were expected' : undefined,
        };
      }

      // Check actual items
      const actualLookup: { [key: string]: number } = {};
      const extraItems: string[] = [];

      for (const item of actualItems) {
        const itemName = item.name;
        const quantity = item.quantity;
        const category = item.category;
        const normalizedName = normalizeItemName(itemName);
        const key = `${category}:${normalizedName}`;
        actualLookup[key] = (actualLookup[key] || 0) + quantity;

        // Check for extra items
        if (!expectedLookup[key] || quantity > expectedLookup[key]) {
          extraItems.push(itemName);
        }
      }

      // Find missing items
      const missingItems: Array<{
        name: string;
        required: number;
        available: number;
        shortfall: number;
        category: string;
      }> = [];

      for (const key in expectedLookup) {
        const expectedQty = expectedLookup[key];
        const actualQty = actualLookup[key] || 0;

        if (actualQty < expectedQty) {
          const [, itemName] = key.split(':', 2);
          missingItems.push({
            name: itemName,
            required: expectedQty,
            available: actualQty,
            shortfall: expectedQty - actualQty,
            category: 'Weapons',
          });
        }
      }

      const isValid = missingItems.length === 0 && extraItems.length === 0;

      return {
        isValid,
        missingItems: missingItems.length > 0 ? missingItems : undefined,
        extraItems: extraItems.length > 0 ? extraItems : undefined,
        reason: !isValid ? 'Items do not match expected trade' : undefined,
      };
    } catch (error) {
      console.error('Error validating trade items:', error);
      return {
        isValid: false,
        reason: 'Validation error',
      };
    }
  }

  /**
   * Make trading decision based on current trade state
   */
  async makeTradingDecision(
    tradeId: string,
    userId: string,
    botId: string,
    action:
      | 'CHECK_USER_TRADE'
      | 'ADD_BOT_ITEMS'
      | 'VALIDATE_AND_ACCEPT'
      | 'CANCEL_TRADE',
    context?: any,
    gameData?: GameData
  ): Promise<TradingDecision> {
    try {
      switch (action) {
        case 'CHECK_USER_TRADE':
          return await this.handleCheckUserTrade(tradeId, userId, botId, gameData);

        case 'ADD_BOT_ITEMS':
          return await this.handleAddBotItems(tradeId, userId, botId, gameData);

        case 'VALIDATE_AND_ACCEPT':
          return await this.handleValidateAndAccept(
            tradeId,
            userId,
            botId,
            context?.actualItems,
            gameData
          );

        case 'CANCEL_TRADE':
          return await this.handleCancelTrade(tradeId, userId, context?.reason);

        default:
          return {
            action: 'DECLINE',
            reason: 'Unknown action',
          };
      }
    } catch (error) {
      console.error('Error making trading decision:', error);
      return {
        action: 'DECLINE',
        reason: 'Decision error',
      };
    }
  }

  /**
   * Step 2: Check if user has a valid trade
   */
  private async handleCheckUserTrade(
    tradeId: string,
    userId: string,
    botId: string,
    gameData?: GameData
  ): Promise<TradingDecision> {
    try {
      const trade = await tradeService.getTradeById(tradeId);
      if (!trade) {
        return {
          action: 'DECLINE',
          reason: 'No valid trade found for user',
        };
      }

      // Check if trade is in progress
      if (trade.status !== TradeStatus.IN_PROGRESS) {
        return {
          action: 'DECLINE',
          reason: 'Trade is not in progress',
        };
      }

      // Validate user eligibility
      const userValidation = await this.validateUserEligibility(userId, gameData);
      if (!userValidation.canTrade) {
        return {
          action: 'DECLINE',
          reason: userValidation.reason || 'User not eligible',
          message: 'level_requirement',
        };
      }

      // Validate bot inventory
      const botValidation = await this.validateBotInventory(tradeId, botId, gameData);
      if (!botValidation.isValid) {
        return {
          action: 'DECLINE',
          reason: 'Bot missing required items',
          data: botValidation.missingItems,
        };
      }

      // Validate user inventory
      const userValidation2 = await this.validateUserInventory(tradeId, userId, gameData);
      if (!userValidation2.isValid) {
        return {
          action: 'DECLINE',
          reason: 'User missing required items',
          message: 'missing_items',
          data: userValidation2.missingItems,
        };
      }

      return {
        action: 'ACCEPT',
        reason: 'User has valid trade and all validations passed',
      };
    } catch (error) {
      console.error('Error checking user trade:', error);
      return {
        action: 'DECLINE',
        reason: 'Error checking user trade',
      };
    }
  }

  /**
   * Step 3: Add bot items to trade
   */
  private async handleAddBotItems(
    tradeId: string,
    userId: string,
    botId: string,
    gameData?: GameData
  ): Promise<TradingDecision> {
    try {
      const trade = await tradeService.getTradeById(tradeId);
      if (!trade) {
        return {
          action: 'DECLINE',
          reason: 'Trade not found',
        };
      }

      // Get items the bot needs to give
      const botItemsToGive = trade.items.filter((item) => item.tradeRole === TradeRole.RECEIVE);

      if (botItemsToGive.length === 0) {
        return {
          action: 'ACCEPT',
          reason: 'No items for bot to add',
        };
      }

      // Validate bot has all required items
      const botValidation = await this.validateBotInventory(tradeId, botId, gameData);
      if (!botValidation.isValid) {
        return {
          action: 'DECLINE',
          reason: 'Bot missing required items',
          data: botValidation.missingItems,
        };
      }

      // Return the items the bot should add
      const itemsToAdd = botItemsToGive.map((item) => ({
        name: item.itemDetails.inGameName,
        quantity: item.quantity,
        category: 'Weapons',
      }));

      return {
        action: 'ACCEPT',
        reason: 'Bot items ready to add',
        data: { itemsToAdd },
      };
    } catch (error) {
      console.error('Error handling add bot items:', error);
      return {
        action: 'DECLINE',
        reason: 'Error preparing bot items',
      };
    }
  }

  /**
   * Step 4: Validate and accept trade
   */
  private async handleValidateAndAccept(
    tradeId: string,
    userId: string,
    botId: string,
    actualItems?: Array<ActualItems>,
    gameData?: GameData
  ): Promise<TradingDecision> {
    try {
      const trade = await tradeService.getTradeById(tradeId);
      if (!trade) {
        return {
          action: 'DECLINE',
          reason: 'Trade not found',
        };
      }

      // Get expected items for user
      const userItemsToGive = trade.items.filter((item) => item.tradeRole === TradeRole.GIVE);
      const expectedItems: any = { Weapons: {} };

      for (const item of userItemsToGive) {
        expectedItems.Weapons[item.itemDetails.inGameName] = item.quantity;
      }

      // Validate user items
      const itemValidation = await this.validateTradeItems(
        tradeId,
        actualItems || [],
        expectedItems
      );
      if (!itemValidation.isValid) {
        if (itemValidation.missingItems && itemValidation.missingItems.length > 0) {
          return {
            action: 'DECLINE',
            reason: 'Missing required items',
            message: 'items_needed',
            data: itemValidation.missingItems,
          };
        } else if (itemValidation.extraItems && itemValidation.extraItems.length > 0) {
          return {
            action: 'DECLINE',
            reason: 'Extra items added',
            message: 'extra_items',
          };
        }
      }

      // Final bot inventory validation
      const botValidation = await this.validateBotInventory(tradeId, botId, gameData);
      if (!botValidation.isValid) {
        return {
          action: 'DECLINE',
          reason: 'Bot inventory validation failed',
          data: botValidation.missingItems,
        };
      }

      return {
        action: 'ACCEPT',
        reason: 'Trade validated successfully',
      };
    } catch (error) {
      console.error('Error validating and accepting trade:', error);
      return {
        action: 'DECLINE',
        reason: 'Error validating trade',
      };
    }
  }

  /**
   * Cancel trade
   */
  private async handleCancelTrade(
    tradeId: string,
    userId: string,
    reason?: string
  ): Promise<TradingDecision> {
    return {
      action: 'CANCEL',
      reason: reason || 'Trade cancelled',
    };
  }

  /**
   * Check if a trade is fraudulent
   */
  async checkTradeFraud(
    tradeId: string,
    userId: string
  ): Promise<{ isFraud: boolean; reason?: string }> {
    try {
      const trade = await tradeService.getTradeById(tradeId);
      if (!trade) {
        return { isFraud: true, reason: 'Trade not found' };
      }

      // Get user's current balance
      const user = await userService.getUser(userId);
      if (!user) {
        return { isFraud: true, reason: 'User not found' };
      }

      // Calculate trade values
      const giveItems = trade.items.filter((item) => item.tradeRole === TradeRole.GIVE);
      const receiveItems = trade.items.filter((item) => item.tradeRole === TradeRole.RECEIVE);

      const givenValue = giveItems.reduce((total, item) => {
        return total.plus(new Decimal(item.price.buyPrice).times(item.quantity));
      }, new Decimal(0));

      const receivedValue = receiveItems.reduce((total, item) => {
        return total.plus(new Decimal(item.price.sellPrice).times(item.quantity));
      }, new Decimal(0));

      // Calculate net change
      const netChange = receivedValue.minus(givenValue);
      const currentBalance =
        user.siteBalance instanceof Decimal ? user.siteBalance : new Decimal(user.siteBalance || 0);

      const newBalance = currentBalance.plus(netChange);

      // Check if trade would make balance negative
      if (newBalance.isNegative()) {
        return {
          isFraud: true,
          reason: `Trade would result in negative balance: ${newBalance.toString()}`,
        };
      }

      return { isFraud: false };
    } catch (error) {
      console.error('Error checking trade fraud:', error);
      return { isFraud: true, reason: 'Fraud check error' };
    }
  }
}

export const tradingDecisionService = TradingDecisionService.getInstance();
