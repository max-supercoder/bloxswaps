import { SiteBalanceTransactionReason } from "@bloxswaps/database";

export const PAGE_SIZE_OPTIONS = [
  { key: "10", label: "10 rows" },
  { key: "25", label: "25 rows" },
  { key: "50", label: "50 rows" },
];

export const ALL_REASONS = Object.values(SiteBalanceTransactionReason);

export const formatDate = (date: Date | string) => {
  const d = new Date(date);
  return d.toLocaleString();
};

export const formatAmount = (
  amount: string | number | { toString(): string },
) => {
  const num = parseFloat(String(amount));
  return num >= 0 ? `+${num.toFixed(2)}` : num.toFixed(2);
};

export const getAmountColor = (
  amount: string | number | { toString(): string },
) => {
  const num = parseFloat(String(amount));
  return num >= 0 ? "text-green-400" : "text-red-400";
};

export const getReasonColor = (reason: string) => {
  switch (reason) {
    case "TRADE":
      return {
        bg: "bg-blue-900/30",
        border: "border-blue-500/30",
        text: "text-blue-400",
      };
    case "AFFILIATE":
      return {
        bg: "bg-purple-900/30",
        border: "border-purple-500/30",
        text: "text-purple-400",
      };
    case "ADMIN":
      return {
        bg: "bg-yellow-900/30",
        border: "border-yellow-500/30",
        text: "text-yellow-400",
      };
    case "BONUS":
      return {
        bg: "bg-green-900/30",
        border: "border-green-500/30",
        text: "text-green-400",
      };
    default:
      return {
        bg: "bg-gray-900/30",
        border: "border-gray-500/30",
        text: "text-gray-400",
      };
  }
};
