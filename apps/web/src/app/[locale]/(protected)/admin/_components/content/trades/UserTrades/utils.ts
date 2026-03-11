export const PAGE_SIZE_OPTIONS = [
  { key: "10", label: "10 rows" },
  { key: "25", label: "25 rows" },
  { key: "50", label: "50 rows" },
];

export const getTradeStatusColor = (status: string) => {
  switch (status) {
    case "COMPLETED":
      return {
        bg: "bg-green-900/30",
        border: "border-green-500/30",
        text: "text-green-400",
      };
    case "PARTIALLY_COMPLETED":
      return {
        bg: "bg-yellow-900/30",
        border: "border-yellow-500/30",
        text: "text-yellow-400",
      };
    case "IN_PROGRESS":
      return {
        bg: "bg-blue-900/30",
        border: "border-blue-500/30",
        text: "text-blue-400",
      };
    case "CANCELLED":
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
    case "COMPLETED":
      return "success";
    case "IN_PROGRESS":
      return "primary";
    case "CANCELLED":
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
  "IN_PROGRESS",
  "PARTIALLY_COMPLETED",
  "COMPLETED",
  "CANCELLED",
] as const;
