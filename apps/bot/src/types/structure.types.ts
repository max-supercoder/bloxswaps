import { Cookies, ItemCategory, TradeStatus, TradeType } from '@prisma/client';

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
  tradeType: TradeType;
}

// Trade items grouped by direction
export type TradeItems = {
  [K in TradeType]: CategoryInventoryMap;
};

// User details type
export interface UserDetails {
  userId: string;
  userName: string;
}

// Trade request structure
export interface TradeRequest {
  userDetails: UserDetails;
  giveItems: CategoryInventoryMap;
  receiveItems: CategoryInventoryMap;
}

// Trade response structure
export type TradeResponse = {
  tradeId: string;
  position: number;
  userId: string;
  userName: string;
  items: TradeItems;
}

// Trade completion
export interface TradeComplete {
  tradeId: string;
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
  userId: string;
  inventory: CategoryInventoryMap;
}

// Database item details
export interface ItemDetails extends Omit<BaseItem, 'quantity' | 'totalQuantity'> {
  assetId: string;
  displayName: string;
  rarity: string;
}

// Database trade item structure
export interface RawTradeItem extends Omit<TradeItem, 'rarity'> {
  tradeId: string;
  id: string;
  assetId: string;
}

// Bot model interface
export interface Bot {
  id: string;
  name: string;
  game: string;
  createdAt: Date;
  placeId?: string | null;
  accessCode?: string | null;
  port: number;
  inventories?: any[];
  cookies?: Cookies[];
}
