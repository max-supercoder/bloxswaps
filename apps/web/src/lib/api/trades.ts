import type {
  BotTradeResponseDto,
  CancelOngoingTradesResponseDto,
  OffsetPaginatedTradesResponseDto,
  OffsetPaginationQueryDto,
  TradeNextCancellationCooldownResponseDto,
  TradeResponseDto,
} from "@bloxswaps/dto";
import type { CreateTradeRequest } from "../../hooks/trade/useTrade";
import { MAX_PAGE_SIZE } from "../constants";
import { api, isNotFound } from "./instance";

export const trades = {
  getActive: async (): Promise<TradeResponseDto | null> => {
    try {
      const response =
        await api.get<ApiResponse<TradeResponseDto>>("/trades/active");
      return response.data.data;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },
  getById: async (tradeId: string) => {
    const response = await api.get<ApiResponse<TradeResponseDto>>(
      `/trades/${tradeId}`,
    );
    return response.data.data;
  },
  create: async (trade: CreateTradeRequest) => {
    const response = await api.post<ApiResponse<TradeResponseDto>>(
      "/trades",
      trade,
    );
    return response.data.data;
  },
  cancel: async () => {
    const response =
      await api.delete<ApiResponse<CancelOngoingTradesResponseDto>>(`/trades`);
    return response.data.data;
  },
  cancelBotTrade: async (botTradeId: BotTradeResponseDto["id"]) => {
    const response = await api.delete<
      ApiResponse<CancelOngoingTradesResponseDto>
    >(`/trades/bot-trades/${botTradeId}`);
    return response.data.data;
  },
  getPastTrades: async ({ page, pageSize }: OffsetPaginationQueryDto) => {
    const response = await api.get<
      ApiResponse<OffsetPaginatedTradesResponseDto>
    >("/trades/past", {
      params: { page, pageSize },
    });
    return response.data.data;
  },
  // Fetch every past trade across pages — page 1 first, then the rest in parallel
  getAllPastTrades: async (): Promise<TradeResponseDto[]> => {
    const first = await trades.getPastTrades({
      page: 1,
      pageSize: MAX_PAGE_SIZE,
    });
    if (first.meta.totalPages <= 1) return first.items;

    const rest = await Promise.all(
      Array.from({ length: first.meta.totalPages - 1 }, (_, i) =>
        trades.getPastTrades({ page: i + 2, pageSize: MAX_PAGE_SIZE }),
      ),
    );
    return [first, ...rest].flatMap((page) => page.items);
  },
  getNextCancellationCooldown:
    async (): Promise<TradeNextCancellationCooldownResponseDto> => {
      const response = await api.get<
        ApiResponse<TradeNextCancellationCooldownResponseDto>
      >("/trades/next-cancellation-cooldown");
      return response.data.data;
    },
};
