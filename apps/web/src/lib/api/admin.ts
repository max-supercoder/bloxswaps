import type {
  CreateGiveawayRequestDto,
  GiveawayResponseDto,
  OffsetPaginatedGiveawaysResponseDto,
  OffsetPaginatedTradesResponseDto,
  OffsetPaginationQueryDto,
  TradeResponseDto,
  TransactionResponseDto,
  UpdateGiveawayRequestDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import { api, handleError } from "./instance";

const incrementUserBalance = async (
  robloxUsername: string,
  siteBalanceIncrement: number,
) => {
  try {
    const { data } = await api.patch<ApiResponse<UserBalanceResponseDto>>(
      `/admin/users/${robloxUsername}/increment-balance`,
      {
        siteBalanceIncrement,
      },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to increment user balance");
  }
};

const getUserBalance = async (robloxUsername: string) => {
  try {
    const { data } = await api.get<ApiResponse<UserBalanceResponseDto>>(
      `/admin/users/${robloxUsername}/balance`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to get user balance");
  }
};
const banUser = async (robloxUsername: string, reason?: string) => {
  try {
    await api.post(`/admin/users/${robloxUsername}/ban`, {
      reason,
    });
  } catch (error) {
    throw handleError(error, "Failed to ban user");
  }
};

const unbanUser = async (robloxUsername: string) => {
  try {
    await api.post(`/admin/users/${robloxUsername}/unban`);
  } catch (error) {
    throw handleError(error, "Failed to unban user");
  }
};

const rescrapePrices = async () => {
  try {
    await api.post("/admin/prices/rescrape");
  } catch (error) {
    throw handleError(error, "Failed to rescrape prices");
  }
};

const fetchUserTrades = async (
  robloxUsername: string,
  { page, pageSize }: OffsetPaginationQueryDto,
) => {
  try {
    const { data } = await api.get<
      ApiResponse<OffsetPaginatedTradesResponseDto>
    >(`/admin/trades/user/${robloxUsername}`, { params: { page, pageSize } });
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch user trades");
  }
};

const fetchUserTransactions = async (robloxUsername: string) => {
  try {
    const { data } = await api.get<ApiResponse<TransactionResponseDto[]>>(
      `/admin/transactions/user/${robloxUsername}`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch user transactions");
  }
};

const fetchTradeById = async (tradeId: string) => {
  try {
    const { data } = await api.get<ApiResponse<TradeResponseDto>>(
      `/admin/trades/${tradeId}`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch trade details");
  }
};

const getSettings = async () => {
  try {
    const { data } =
      await api.get<ApiResponse<{ "trade.active": boolean }>>(
        "/admin/settings",
      );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch settings");
  }
};

const updateSettings = async (settings: { "trade.active"?: boolean }) => {
  try {
    await api.patch("/admin/settings", settings);
  } catch (error) {
    throw handleError(error, "Failed to update settings");
  }
};

const updateItemManualPrice = async (
  itemDetailsId: string,
  manualPrice: boolean,
) => {
  try {
    await api.patch(`/admin/items/${itemDetailsId}/manual-price`, {
      manualPrice,
    });
  } catch (error) {
    throw handleError(error, "Failed to update manual price");
  }
};

const createPrice = async (data: {
  itemDetailsId: string;
  marketPrice: number;
  buyPrice: number;
  sellPrice: number;
  demand: number;
}) => {
  try {
    await api.post("/admin/prices", data);
  } catch (error) {
    throw handleError(error, "Failed to create price");
  }
};

const createGiveaway = async (data: CreateGiveawayRequestDto) => {
  try {
    const { data: response } = await api.post<ApiResponse<GiveawayResponseDto>>(
      "/admin/giveaways",
      data,
    );
    return response.data;
  } catch (error) {
    throw handleError(error, "Failed to create giveaway");
  }
};

const listGiveaways = async ({ page, pageSize }: OffsetPaginationQueryDto) => {
  try {
    const { data } = await api.get<
      ApiResponse<OffsetPaginatedGiveawaysResponseDto>
    >("/admin/giveaways", { params: { page, pageSize } });
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch giveaways");
  }
};

const updateGiveaway = async (
  giveawayId: number,
  data: UpdateGiveawayRequestDto,
) => {
  try {
    const { data: response } = await api.patch<
      ApiResponse<GiveawayResponseDto>
    >(`/admin/giveaways/${giveawayId}`, data);
    return response.data;
  } catch (error) {
    throw handleError(error, "Failed to update giveaway");
  }
};

export const admin = {
  incrementUserBalance,
  banUser,
  unbanUser,
  rescrapePrices,
  fetchUserTrades,
  fetchUserTransactions,
  getUserBalance,
  fetchTradeById,
  getSettings,
  updateSettings,
  updateItemManualPrice,
  createPrice,
  createGiveaway,
  listGiveaways,
  updateGiveaway,
};
