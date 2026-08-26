import { LoginMethod } from "@bloxswaps/common";
import type {
  AccessTokenResponseDto,
  FriendChallengeResponseDto,
  RobloxUsernameRequestDto,
} from "@bloxswaps/dto";
import { api } from "./instance";

type PassphraseResponse = {
  passphrase: string;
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

  // The two proofs are separate endpoints now, so the method picks the route rather than a field.
  // Only the access token comes back here; the refresh cookie is set by the same response.
  login: async (
    robloxUsername: RobloxUsernameRequestDto["robloxUsername"],
    loginMethod: LoginMethod = LoginMethod.Passphrase,
  ) => {
    const body: RobloxUsernameRequestDto = { robloxUsername };
    const response = await api.post<ApiResponse<AccessTokenResponseDto>>(
      loginMethod === LoginMethod.FriendRequest
        ? "/auth/login/friend-challenge"
        : "/auth/login/passphrase",
      body,
    );
    return response.data.data.accessToken;
  },

  logout: async () => {
    await api.post("/auth/logout");
  },
};
