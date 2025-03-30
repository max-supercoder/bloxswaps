import { TradeStatus, TradeRole, ItemRarity } from '@bloxswaps/database';

// Basic item structure (matches BaseItemSchema)
export interface ItemDetails {
  inGameName: string;
  displayName: string;
  category: string;
  rarity: ItemRarity;
  type: string;
  assetId: string;
  year: number;
  image: string,
  chroma: boolean
}

// Category-based inventory mapping
export type CategoryInventoryMap = {
  [K in string]: Record<string, number>;
};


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
  userId: string;
  reason?: string;
}

// Bot inventory item structure (simplified version of BaseItem for inventory sync)
export interface BotInventoryItem {
  inGameName: string;
  category: string;
  quantity: number;
}

// Bot inventory structure (matches BotInventorySchema)
export interface BotInventory {
  id: string;
  name?: string;
  game?: string;
  inventory: BotInventoryItem[];
}

// User inventory structure
export interface UserInventory {
  game: string;
  userId: string;
  inventory: CategoryInventoryMap;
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
  botId: string;
  inGameName: string;
  quantity: number;
}

// Bot cookie interface (matches Prisma BotCookie model)
export interface BotCookie {
  id: string;
  cookie: string;
  botId: string;
  bot?: Bot;
}
