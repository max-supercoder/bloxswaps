import type {
  ActiveTradeApiResponse,
  CreateTradeApiResponse,
  TradeHistoryResponse,
  TradePollApiResponse,
} from "../../@types/api.responses";
import type { CreateTradeRequest } from "../../hooks/trade/useTrade";
import { api } from "./instance";

export const trades = {
  getActive: async () => {
    const response = await api.get<ActiveTradeApiResponse>("/trades/active");
    return response.data.data;
  },
  getById: async (tradeId: string) => {
    const response = await api.get<TradePollApiResponse>(`/trades/${tradeId}`);
    return response.data.data;
  },
  create: async (trade: CreateTradeRequest) => {
    const response = await api.post<CreateTradeApiResponse>("/trades", trade);
    return response.data.data;
  },
  cancel: async () => {
    const response = await api.delete(`/trades`);
    return response.data.data;
  },
  getPastTrades: async () => {
    const response = await api.get<TradeHistoryResponse>("/trades/past");
    return response.data.data;
  },
};
