import type {
  BotTradeResponseDto,
  TradeNextCancellationCooldownResponseDto,
} from "@bloxswaps/dto";
import type { TradeItemWithMeta } from "../TradeItems";

export type DecoratedLeg = BotTradeResponseDto & {
  joinUrl: string | null;
  addUrl: string;
  giveItems: TradeItemWithMeta[];
  receiveItems: TradeItemWithMeta[];
  giveValue: number;
  receiveValue: number;
  // The value this leg moves for the user: deposit legs give, withdraw legs receive.
  legValue: number;
  itemCount: number;
  isDeposit: boolean;
};

export type PredictedCooldownSeconds =
  | TradeNextCancellationCooldownResponseDto["cooldownSeconds"]
  | null;

// Shared by the list and its rows — threaded down from the modal.
export interface LegActionProps {
  depositPending: boolean;
  cancellingLegId: BotTradeResponseDto["id"] | null;
  // True while any cancel (whole-trade or a sibling leg) is in flight — blocks other cancels.
  isCancelling: boolean;
  onCancelLeg: (botTradeId: BotTradeResponseDto["id"]) => void;
  predictedCooldownSeconds: PredictedCooldownSeconds;
  isPredictingCooldown: boolean;
  noItemsText: string;
}
