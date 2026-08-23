import type { LoginMethod } from "@bloxswaps/common";
import type {
  AccessTokenResponseDto,
  FriendChallengeResponseDto,
  RobloxUsernameRequestDto,
} from "@bloxswaps/dto";
import { api } from "./instance";

type PassphraseResponse = {
  passphrase: string;
};

// Which endpoint proves ownership of the account. Both return the same token pair.
const LOGIN_PATH: Record<LoginMethod, string> = {
  passphrase: "/auth/login/passphrase",
  friendRequest: "/auth/login/friend-challenge",
};

export const auth = {
  getPassphrase: async (
    robloxUsername: RobloxUsernameRequestDto["robloxUsername"],
  ) => {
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
    robloxUsername: RobloxUsernameRequestDto["robloxUsername"],
    loginMethod: LoginMethod = "passphrase",
  ) => {
    const body: RobloxUsernameRequestDto = { robloxUsername };
    const response = await api.post<ApiResponse<AccessTokenResponseDto>>(
      LOGIN_PATH[loginMethod],
      body,
    );
    return response.data.data.accessToken;
  },

  // Trades the httpOnly refresh cookie for a new access token. The cookie is rotated in the same
  // response, so only one of these may be in flight at a time.
  refresh: async () => {
    const response =
      await api.post<ApiResponse<AccessTokenResponseDto>>("/auth/refresh");
    return response.data.data.accessToken;
  },

  logout: async () => {
    await api.post("/auth/logout");
  },
};
