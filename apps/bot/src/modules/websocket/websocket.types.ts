import type {
  Bot,
  BotTrade,
  TradeCancelReason,
  User,
} from "@bloxswaps/database";
import type { z } from "zod";
import type { ItemsMapSchema } from "../../schemas/shared/common.schema";
import type { GameData, TradeItem } from "./schemas";

export type MessageData =
  | Record<string, unknown>
  | string
  | number
  | boolean
  | null;

export type BotAction =
  | "accept_trade"
  | "decline_trade"
  | "add_items_to_trade"
  | "remove_items_from_trade"
  | "update_trade"
  | "cancel_trade"
  | "complete_trade"
  | "send_user_message"
  | "get_user_inventory"
  | "get_user_game_data"
  | "get_all_players"
  | "update_item_details"
  | "send_trade_request"
  | "get_inventory_quantities"
  | "delete_settlement";

export interface TradeState {
  tradeId: BotTrade["id"]; // this no longer refers to the trade id, but the bot trade id
  userId: User["id"]; // this refers to the user id in the database
  robloxUserId: User["robloxUserId"];
  robloxUsername: User["robloxUsername"];
  startedAt?: number; // ms epoch — stamped by setBotTrade on first set, preserved across updates
  cancellationReason?: TradeCancelReason;
  acceptRequestedAt?: number;
  botItemsAdded: boolean;
  userItems: TradeItem[];
  botItems: TradeItem[];
  expectedItems: TradeItem[];
  expectedBotItems: TradeItem[];
  gameData: GameData;
}

interface BaseMessage {
  messageId: string;
  botId: Bot["id"];
  type: string;
  timestamp: number;
}

export interface BotActionRequest extends BaseMessage {
  type: "bot_action";
  action: BotAction;
  data?: MessageData;
}

type Player = {
  displayName: User["robloxDisplayName"];
  username: User["robloxUsername"];
  userId: number; // Lua sends the roblox id as a number; User.robloxUserId is a String column
  isLoaded: boolean;
  Level?: number;
  Prestige?: number;
};

type PreciseBotActionPayloads = {
  cancel_trade: {
    executionTime: number;
    error?: string;
  };
  accept_trade: {
    error?: string;
  };
  decline_trade: {
    error?: string;
  };
  add_items_to_trade: {
    itemsAdded: number;
    itemsFailed: number;
    totalItems: number;
  };
  send_user_message: {
    error?: string;
  };
  get_user_inventory: {
    items?: z.infer<typeof ItemsMapSchema>;
    playerName: User["robloxUsername"];
  };
  get_all_players: {
    players: Player[];
  };
  update_item_details: {
    itemCount: number;
    error?: string;
  };
  send_trade_request: {
    playerName: User["robloxUsername"];
    error?: string;
  };
  get_inventory_quantities: {
    quantities: Record<string, number>;
  };
};

type GenericBotActionPayloads = {
  [Action in Exclude<BotAction, keyof PreciseBotActionPayloads>]: Record<
    string,
    unknown
  >;
};

type BotActionResponsePayloadMap = PreciseBotActionPayloads &
  GenericBotActionPayloads;

type BotActionResponseData<Action extends BotAction = BotAction> = {
  action: Action;
} & BotActionResponsePayloadMap[Action];

export interface BotActionResponse<Action extends BotAction = BotAction>
  extends BaseMessage {
  type: "bot_action_response";
  success: boolean;
  data?: BotActionResponseData<Action>;
  error?: string;
}
