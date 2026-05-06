import type {
  RobloxUsernameRequestDto,
  SessionResponseDto,
  UserResponseDto,
} from "@bloxswaps/dto";
import { api } from "./instance";

type PassphraseResponse = {
  passphrase: string;
};

type LoginResponse = {
  user: UserResponseDto;
};

export const auth = {
  getSession: async () => {
    const response =
      await api.get<ApiResponse<SessionResponseDto>>("/auth/session");
    return response.data.data;
  },

  getPassphrase: async (robloxUsername: string) => {
    const body: RobloxUsernameRequestDto = { robloxUsername };
    const response = await api.post<ApiResponse<PassphraseResponse>>(
      "/auth/passphrase",
      body,
    );
    return response.data.data.passphrase;
  },

  login: async (robloxUsername: string) => {
    const body: RobloxUsernameRequestDto = { robloxUsername };
    const response = await api.post<ApiResponse<LoginResponse>>(
      "/auth/login",
      body,
    );
    return response.data.data;
  },

  logout: async () => {
    await api.post("/auth/logout");
  },
};
