import type { TradeResponseDto } from "@bloxswaps/dto";
import type { CreateTradeRequest } from "../../hooks/trade/useTrade";
import { api } from "./instance";

export const trades = {
  getActive: async () => {
    const response =
      await api.get<ApiResponse<TradeResponseDto>>("/trades/active");
    return response.data.data;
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
    const response = await api.delete(`/trades`);
    return response.data.data;
  },
  getPastTrades: async () => {
    const response =
      await api.get<ApiResponse<TradeResponseDto[]>>("/trades/past");
    return response.data.data;
  },
};
