import {
  InventoryRequestApiResponse,
  InventoryRequestPollApiResponse,
  UserInventoryApiResponse,
} from '../../@types/api.responses';
import { api } from './instance';

export const inventory = {
  get: async () => {
    const response = await api.get<UserInventoryApiResponse>('/inventory');
    return response.data.data;
  },
  request: async () => {
    const response = await api.post<InventoryRequestApiResponse>('/inventory/request');
    return response.data.data;
  },
  getRequest: async () => {
    const response = await api.get<InventoryRequestApiResponse>('/inventory/request');
    return response.data.data;
  },
  getRequestById: async (requestId: string) => {
    const response = await api.get<InventoryRequestPollApiResponse>(
      `/inventory/request/${requestId}`
    );
    return response.data.data;
  },
};
