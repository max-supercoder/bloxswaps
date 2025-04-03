import axios, { isAxiosError } from 'axios';
import {
  ActiveTradeApiResponse,
  InventoryRequestResponse,
  SessionApiResponse,
  SiteInventoryApiResponse,
  TradeApiResponse,
  UserInventoryApiResponse,
} from '../@types/api.responses';

const api = axios.create({
  baseURL: 'https://426b02044643.ngrok.app',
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

export default api;
