import type { Operator } from "@botops/src/types/operator";
import { api, handleError } from "./instance";

const get = async () => {
  try {
    const { data } = await api.get<ApiResponse<Operator>>("/me");
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to read your Cloudflare Access identity");
  }
};

export const operator = { get };
