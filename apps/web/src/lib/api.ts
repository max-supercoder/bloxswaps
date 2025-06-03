import axios, { isAxiosError } from 'axios';
import {
  ActiveTradeApiResponse,
  CreateTradeApiResponse,
  InventoryRequestApiResponse,
  InventoryRequestPollApiResponse,
  SessionApiResponse,
  TradePollApiResponse,
  UserBalanceApiResponse,
  UserInventoryApiResponse,
} from '../@types/api.responses';
import { CreateTradeRequest } from '../hooks/useTrade';

// Create API client with response cache control
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URI,
  withCredentials: true,
  timeout: 10000, // 10 second timeout
  headers: {
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
  },
});

// Add response interceptor for better error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.config?.url, error.response?.status);
    return Promise.reject(error);
  }
);

const handleError = (error: unknown, message?: string): Error => {
  if (isAxiosError(error)) {
    return new Error(
      message ? `${message}: ${error.response?.data.message}` : error.response?.data.message
    );
  }
  return new Error(message ? `${message}: ${(error as Error).message}` : (error as Error).message);
};

export const getActiveTrade = async () => {
  try {
    const response = await api.get<ActiveTradeApiResponse>('/trades');
    return response.data.data;
  } catch (error) {
    throw handleError(error, 'Failed to fetch active trades');
  }
};

export const getSession = async () => {
  try {
    const response = await api.get<SessionApiResponse>('/auth/session');
    return response.data.data;
  } catch (error) {
    throw handleError(error, 'Failed to fetch session');
  }
};

export const getUserInventory = async () => {
  try {
    const response = await api.get<UserInventoryApiResponse>('/inventory');
    return response.data.data;
  } catch (error) {
    throw handleError(error, 'Failed to fetch user inventory');
  }
};

export const getUserBalance = async () => {
  try {
    const response = await api.get<UserBalanceApiResponse>('/user/balance');
    return response.data.data.siteBalance;
  } catch (error) {
    throw handleError(error, 'Failed to fetch user balance');
  }
};

export const getTrade = async (tradeId: string) => {
  try {
    const response = await api.get<TradePollApiResponse>(`/trades/${tradeId}`);
    return response.data.data;
  } catch (error) {
    throw handleError(error, 'Failed to fetch trade');
  }
};

export const makeInventoryRequest = async () => {
  try {
    const response = await api.post<InventoryRequestApiResponse>('/inventory/request');
    return response.data.data;
  } catch (error) {
    throw handleError(error, 'Failed to make inventory request');
  }
};

export const getInventoryRequest = async () => {
  try {
    const response = await api.get<InventoryRequestApiResponse>('/inventory/request');
    return response.data.data;
  } catch (error) {
    throw handleError(error, 'Failed to get inventory request');
  }
};

export const getInventoryRequestById = async (requestId: string) => {
  try {
    const response = await api.get<InventoryRequestPollApiResponse>(
      `/inventory/request/${requestId}`
    );
    return response.data.data;
  } catch (error) {
    throw handleError(error, 'Failed to get inventory request by id');
  }
};

export const createTrade = async (trade: CreateTradeRequest) => {
  try {
    const response = await api.post<CreateTradeApiResponse>('/trades', trade);
    return response.data.data;
  } catch (error) {
    throw handleError(error, 'Failed to create trade');
  }
};

export const cancelTrade = async () => {
  try {
    const response = await api.delete(`/trades`);
    return response.data.data;
  } catch (error) {
    throw handleError(error, 'Failed to cancel trade');
  }
};

export default api;
