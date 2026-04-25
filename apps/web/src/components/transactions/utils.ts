import { SiteBalanceTransactionReason } from "@bloxswaps/database";

export const ALL_REASONS = Object.values(SiteBalanceTransactionReason);

export const formatTransactionDate = (date: Date | string, locale: string) =>
  new Date(date).toLocaleString(locale);

export const formatTransactionAmount = (
  amount: string | number | { toString(): string },
) => {
  const num = Number.parseFloat(String(amount));
  return num >= 0 ? `+${num.toFixed(2)}` : num.toFixed(2);
};

export const getTransactionAmountColor = (
  amount: string | number | { toString(): string },
) => {
  const num = Number.parseFloat(String(amount));
  return num >= 0 ? "text-success" : "text-danger";
};

export const getTransactionReasonColor = (reason: string) => {
  switch (reason) {
    case "TRADE":
      return {
        bg: "bg-blue-500/10",
        border: "border-blue-500/30",
        text: "text-blue-400",
      };
    case "AFFILIATE":
      return {
        bg: "bg-purple-500/10",
        border: "border-purple-500/30",
        text: "text-purple-400",
      };
    case "ADMIN":
      return {
        bg: "bg-warning/10",
        border: "border-warning/30",
        text: "text-warning",
      };
    case "BONUS":
      return {
        bg: "bg-success/10",
        border: "border-success/30",
        text: "text-success",
      };
    default:
      return {
        bg: "bg-foreground/5",
        border: "border-foreground/20",
        text: "text-foreground/60",
      };
  }
};
