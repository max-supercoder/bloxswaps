import { BotTradeStatus, TradeStatus } from "@bloxswaps/database";

export const getTradeStatusColor = (status: string) => {
  switch (status) {
    case TradeStatus.COMPLETED:
      return {
        bg: "bg-green-900/30",
        border: "border-green-500/30",
        text: "text-green-400",
      };
    case TradeStatus.PARTIALLY_COMPLETED:
      return {
        bg: "bg-yellow-900/30",
        border: "border-yellow-500/30",
        text: "text-yellow-400",
      };
    case TradeStatus.IN_PROGRESS:
      return {
        bg: "bg-blue-900/30",
        border: "border-blue-500/30",
        text: "text-blue-400",
      };
    case TradeStatus.CANCELLED:
      return {
        bg: "bg-red-900/30",
        border: "border-red-500/30",
        text: "text-red-400",
      };
    default:
      return {
        bg: "bg-gray-900/30",
        border: "border-gray-500/30",
        text: "text-gray-400",
      };
  }
};

export const getBotTradeStatusColor = (status: string) => {
  switch (status) {
    case BotTradeStatus.COMPLETED:
      return "success";
    case BotTradeStatus.IN_PROGRESS:
      return "accent";
    case BotTradeStatus.CANCELLED:
      return "danger";
    default:
      return "default";
  }
};

export const formatDate = (date: Date | string) => {
  const d = new Date(date);
  return d.toLocaleString();
};

export const ALL_STATUSES = [
  TradeStatus.IN_PROGRESS,
  TradeStatus.PARTIALLY_COMPLETED,
  TradeStatus.COMPLETED,
  TradeStatus.CANCELLED,
] as const;
