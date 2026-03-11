import type { RobloxUsernameRequestDto } from "@bloxswaps/dto";
import type {
  LoginApiResponse,
  PassphraseApiResponse,
  SessionApiResponse,
} from "../../@types/api.responses";
import { api } from "./instance";

export const auth = {
  getSession: async () => {
    const response = await api.get<SessionApiResponse>("/auth/session");
    return response.data.data;
  },

  getPassphrase: async (robloxUsername: string) => {
    const body: RobloxUsernameRequestDto = { robloxUsername };
    const response = await api.post<PassphraseApiResponse>(
      "/auth/passphrase",
      body,
    );
    return response.data.data.passphrase;
  },

  login: async (robloxUsername: string) => {
    const body: RobloxUsernameRequestDto = { robloxUsername };
    const response = await api.post<LoginApiResponse>("/auth/login", body);
    return response.data.data;
  },

  logout: async () => {
    await api.post("/auth/logout");
  },
};
