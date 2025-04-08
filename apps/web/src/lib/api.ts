import axios, { isAxiosError } from 'axios';
import {
  ActiveTradeApiResponse,
  InventoryRequestResponse,
  SessionApiResponse,
  SiteInventoryApiResponse,
  TradeApiResponse,
  UserInventoryApiResponse,
} from '../@types/api.responses';
import { CreateTradeRequest } from '../hooks/useTrade';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
});

export const getActiveTrade = async () => {
  try {
    const response = await api.get<ActiveTradeApiResponse>('/trades');
    return response.data.data;
  } catch (error) {
    throw new Error((error as Error).message || 'Failed to fetch active trades');
  }
};

export const getSession = async () => {
  try {
    const response = await api.get<SessionApiResponse>('/auth/session');
    return response.data.data;
  } catch (error) {
    throw new Error((error as Error).message || 'Failed to fetch session');
  }
};

export const getUserInventory = async () => {
  try {
    const response = await api.get<UserInventoryApiResponse>('/inventory/user');
    return response.data.data;
  } catch (error) {
    throw new Error((error as Error).message || 'Failed to fetch user inventory');
  }
};

export const getSiteInventory = async () => {
  try {
    const response = await api.get<SiteInventoryApiResponse>('/inventory');
    return response.data.data;
  } catch (error) {
    console.log({ error });
    throw new Error((error as Error).message || 'Failed to fetch site inventory');
  }
};

export const getTrade = async (tradeId: string) => {
  try {
    const response = await api.get<TradeApiResponse>(`/trades/${tradeId}`);
    return response.data.data;
  } catch (error) {
    throw new Error((error as Error).message || 'Failed to fetch trade');
  }
};

export const makeInventoryRequest = async () => {
  try {
    const response = await api.post<InventoryRequestResponse>('/inventory/request');
    return response.data.data;
  } catch (error) {
    if (isAxiosError(error)) {
      throw new Error(error.response?.data.message || 'Failed to make inventory request');
    }
    throw new Error((error as Error).message || 'Failed to make inventory request');
  }
};

export const createTrade = async (trade: CreateTradeRequest) => {
  try {
    const response = await api.post<TradeApiResponse>('/trades', trade);
    return response.data.data;
  } catch (error) {
    throw new Error((error as Error).message || 'Failed to create trade');
  }
};
export const cancelTrade = async () => {
  try {
    const response = await api.delete(`/trades`);
    return response.data.data;
  } catch (error) {
    throw new Error((error as Error).message || 'Failed to cancel trade');
  }
};

export default api;
