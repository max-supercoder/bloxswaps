import { ItemCategory, TradeStatus, TradeRole } from '@bloxswaps/database';

// Basic item structure (matches BaseItemSchema)
export interface BaseItem {
  inGameName: string;
  displayName?: string;
  category: ItemCategory;
  quantity: number;
  rarity?: string;
  assetId?: string;
  totalQuantity?: number;
}

// Category-based inventory mapping
export type CategoryInventoryMap = {
  [K in ItemCategory]: Record<string, number>;
};

// Trade item extends base item with trade-specific fields
export interface TradeItem extends BaseItem {
  assetId: string;
}

// Trade items grouped by direction
export type TradeItems = {
  giveItems: CategoryInventoryMap;
  receiveItems: CategoryInventoryMap;
};



// Trade request structure
export interface TradeRequest {
  userId: string;
  giveItems: CategoryInventoryMap;
  receiveItems: CategoryInventoryMap;
}

// Trade response structure
export interface TradeResponse {
  tradeId: number;
  userId: string;
  items: TradeItems;
}

// Trade completion
export interface TradeComplete {
  tradeId: number;
  status: TradeStatus;
  reason?: string;
}

// Bot inventory item structure (simplified version of BaseItem for inventory sync)
export interface BotInventoryItem {
  inGameName: string;
  category: ItemCategory;
  quantity: number;
}

// Bot inventory structure (matches BotInventorySchema)
export interface BotInventory {
  id: string;
  name?: string;
  game: string;
  inventory: BotInventoryItem[];
}

// User inventory structure
export interface UserInventory {
  game: string;
  userId: string;
  inventory: CategoryInventoryMap;
}

// Database item details (matches Prisma ItemDetails model)
export interface ItemDetails {
  id: string;
  inGameName: string;
  displayName: string;
  rarity: string;
  category: ItemCategory;
  assetId: string;
  totalQuantity: number;
  availableQuantity: number;
}

// Database trade item structure
export interface RawTradeItem {
  id: number;
  quantity: number;
  tradeRole: TradeRole;
  itemDetailsId: string;
  tradeId: number;
  priceId: number;
}

// Bot model interface (matches Prisma Bot model)
export interface Bot {
  id: string;
  name: string;
  inventories?: BotInventoryData[];
  createdAt: Date;
  placeId?: string | null;
  accessCode?: string | null;
  port?: number | null;
  cookie?: BotCookie[];
}

// Bot inventory database structure (matches Prisma BotInventory model)
export interface BotInventoryData {
  id: number;
  botId: string;
  itemDetailsId: string;
  quantity: number;
  itemDetails?: ItemDetails;
  bot?: Bot;
}

// Bot cookie interface (matches Prisma BotCookie model)
export interface BotCookie {
  id: string;
  cookie: string;
  botId: string;
  bot?: Bot;
}
