import type { SessionApiResponse } from "../../@types/api.responses";
import { api } from "./instance";

export const auth = {
  getSession: async () => {
    const response = await api.get<SessionApiResponse>("/auth/session");
    return response.data.data;
  },
};
