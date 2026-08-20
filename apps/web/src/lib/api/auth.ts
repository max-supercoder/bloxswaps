import type {
  FriendChallengeResponseDto,
  LoginRequestDto,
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

  getFriendChallenge: async (
    robloxUsername: RobloxUsernameRequestDto["robloxUsername"],
  ) => {
    const body: RobloxUsernameRequestDto = { robloxUsername };
    const response = await api.post<ApiResponse<FriendChallengeResponseDto>>(
      "/auth/friend-challenge",
      body,
    );
    return response.data.data.bots;
  },

  login: async (
    robloxUsername: LoginRequestDto["robloxUsername"],
    loginMethod?: LoginRequestDto["loginMethod"],
  ) => {
    const body: LoginRequestDto = { robloxUsername, loginMethod };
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
