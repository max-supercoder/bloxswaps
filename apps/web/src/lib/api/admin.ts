import type {
  CreateItemGroupRequestDto,
  ItemGroupResponseDto,
  OffsetPaginatedTradesResponseDto,
  OffsetPaginationQueryDto,
  SettingRequestResponseDto,
  TradeResponseDto,
  TransactionResponseDto,
  UpdateItemGroupRequestDto,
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
      await api.get<ApiResponse<SettingRequestResponseDto>>("/admin/settings");
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch settings");
  }
};

const updateSettings = async (settings: Partial<SettingRequestResponseDto>) => {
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

const getItemGroups = async () => {
  try {
    const { data } =
      await api.get<ApiResponse<ItemGroupResponseDto[]>>("/admin/item-groups");
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch item groups");
  }
};

const createItemGroup = async (dto: CreateItemGroupRequestDto) => {
  try {
    const { data } = await api.post<ApiResponse<ItemGroupResponseDto>>(
      "/admin/item-groups",
      dto,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to create item group");
  }
};

const updateItemGroup = async (id: string, dto: UpdateItemGroupRequestDto) => {
  try {
    const { data } = await api.patch<ApiResponse<ItemGroupResponseDto>>(
      `/admin/item-groups/${id}`,
      dto,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to update item group");
  }
};

const deleteItemGroup = async (id: string) => {
  try {
    await api.delete(`/admin/item-groups/${id}`);
  } catch (error) {
    throw handleError(error, "Failed to delete item group");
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
  getItemGroups,
  createItemGroup,
  updateItemGroup,
  deleteItemGroup,
};
