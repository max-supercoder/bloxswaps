import type {
  ItemDetails,
  ItemGroup,
  Price,
  Trade,
  User,
} from "@bloxswaps/database";
import type {
  BanUserRequestDto,
  CreateGiveawayRequestDto,
  CreateItemGroupRequestDto,
  DaysRangeQueryDto,
  GiveawayResponseDto,
  IncrementUserBalanceRequestDto,
  ItemGroupResponseDto,
  OffsetPaginatedGiveawaysResponseDto,
  OffsetPaginatedTradesResponseDto,
  OffsetPaginationQueryDto,
  SettingRequestResponseDto,
  StockHistoryResponseDto,
  TradeResponseDto,
  TransactionResponseDto,
  UpdateGiveawayRequestDto,
  UpdateItemGroupRequestDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import { MAX_PAGE_SIZE } from "../constants";
import { api, handleError } from "./instance";

const incrementUserBalance = async (
  robloxUserId: User["robloxUserId"],
  siteBalanceIncrement: IncrementUserBalanceRequestDto["siteBalanceIncrement"],
) => {
  try {
    const { data } = await api.patch<ApiResponse<UserBalanceResponseDto>>(
      `/admin/users/${robloxUserId}/increment-balance`,
      {
        siteBalanceIncrement,
      },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to increment user balance");
  }
};

const getUserBalance = async (robloxUserId: User["robloxUserId"]) => {
  try {
    const { data } = await api.get<ApiResponse<UserBalanceResponseDto>>(
      `/admin/users/${robloxUserId}/balance`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to get user balance");
  }
};
const banUser = async (
  robloxUserId: User["robloxUserId"],
  reason?: BanUserRequestDto["reason"],
) => {
  try {
    await api.post(`/admin/users/${robloxUserId}/ban`, {
      reason,
    });
  } catch (error) {
    throw handleError(error, "Failed to ban user");
  }
};

const unbanUser = async (robloxUserId: User["robloxUserId"]) => {
  try {
    await api.post(`/admin/users/${robloxUserId}/unban`);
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
  robloxUserId: User["robloxUserId"],
  { page, pageSize }: OffsetPaginationQueryDto,
) => {
  try {
    const { data } = await api.get<
      ApiResponse<OffsetPaginatedTradesResponseDto>
    >(`/admin/trades/user/${robloxUserId}`, { params: { page, pageSize } });
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch user trades");
  }
};

// Fetch every trade for a user across pages — page 1 first, then the rest in parallel
const fetchAllUserTrades = async (
  robloxUserId: User["robloxUserId"],
): Promise<TradeResponseDto[]> => {
  const first = await fetchUserTrades(robloxUserId, {
    page: 1,
    pageSize: MAX_PAGE_SIZE,
  });
  if (first.meta.totalPages <= 1) return first.items;

  const rest = await Promise.all(
    Array.from({ length: first.meta.totalPages - 1 }, (_, i) =>
      fetchUserTrades(robloxUserId, { page: i + 2, pageSize: MAX_PAGE_SIZE }),
    ),
  );
  return [first, ...rest].flatMap((page) => page.items);
};

const fetchUserTransactions = async (robloxUserId: User["robloxUserId"]) => {
  try {
    const { data } = await api.get<ApiResponse<TransactionResponseDto[]>>(
      `/admin/transactions/user/${robloxUserId}`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch user transactions");
  }
};

const fetchTradeById = async (tradeId: Trade["id"]) => {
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
  itemDetailsId: ItemDetails["id"],
  manualPrice: ItemDetails["manualPrice"],
) => {
  try {
    await api.patch(`/admin/items/${itemDetailsId}/manual-price`, {
      manualPrice,
    });
  } catch (error) {
    throw handleError(error, "Failed to update manual price");
  }
};

const updateItemStockLimit = async (
  itemDetailsId: ItemDetails["id"],
  stockLimit: ItemDetails["stockLimit"],
) => {
  try {
    await api.patch(`/admin/items/${itemDetailsId}/stock-limit`, {
      stockLimit,
    });
  } catch (error) {
    throw handleError(error, "Failed to update stock limit");
  }
};

const createPrice = async (data: {
  itemDetailsId: ItemDetails["id"];
  // marketPrice/buyPrice/sellPrice are Decimal columns sent over the wire as numbers
  marketPrice: number;
  buyPrice: number;
  sellPrice: number;
  demand: NonNullable<Price["demand"]>;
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
  giveawayId: GiveawayResponseDto["id"],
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

const updateItemGroup = async (
  id: ItemGroup["id"],
  dto: UpdateItemGroupRequestDto,
) => {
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

const deleteItemGroup = async (id: ItemGroup["id"]) => {
  try {
    await api.delete(`/admin/item-groups/${id}`);
  } catch (error) {
    throw handleError(error, "Failed to delete item group");
  }
};

const getItemStockHistory = async (
  itemDetailsId: ItemDetails["id"],
  days: DaysRangeQueryDto["days"],
) => {
  try {
    const { data } = await api.get<ApiResponse<StockHistoryResponseDto>>(
      `/admin/items/${itemDetailsId}/stock-history`,
      { params: { days } },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to fetch item stock history");
  }
};

export const admin = {
  getItemStockHistory,
  incrementUserBalance,
  banUser,
  unbanUser,
  rescrapePrices,
  fetchUserTrades,
  fetchAllUserTrades,
  fetchUserTransactions,
  getUserBalance,
  fetchTradeById,
  getSettings,
  updateSettings,
  updateItemManualPrice,
  updateItemStockLimit,
  createPrice,
  createGiveaway,
  listGiveaways,
  updateGiveaway,
  getItemGroups,
  createItemGroup,
  updateItemGroup,
  deleteItemGroup,
};
