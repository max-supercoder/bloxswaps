import type { Bot, TradeCancelReason } from "@bloxswaps/database";

export type FleetEventType =
  | "trade.started"
  | "trade.completed"
  | "trade.cancelled"
  | "ws.connected"
  | "ws.disconnected"
  | "ws.pong_missed"
  | "adb.connect_failed"
  | "emulator.restart"
  | "cookie.401"
  | "captcha.detected"
  | "lobby.reconcile"
  | "block.queued"
  | "block.applied"
  | "inventory.sync"
  | "vip.reset"
  | "settlement.corrupt";

export type EventSeverity = "error" | "warn" | "info" | "debug";

export interface FleetEvent {
  // Redis stream entry id ("1753500000000-0") — the cursor /api/events?after= takes
  id: string;
  type: FleetEventType;
  severity: EventSeverity;
  message: string;
  occurredAt: number;
  // Fleet-wide events (host restarts, item-details sync) carry no bot
  botId: Bot["id"] | null;
  // Only set on trade.cancelled
  cancelReason: TradeCancelReason | null;
}
