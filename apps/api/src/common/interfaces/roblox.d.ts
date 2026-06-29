namespace RobloxApi {
  interface GetUserResponse {
    description: string;
    created: Date;
    isBanned: boolean;
    externalAppDisplayName: string;
    hasVerifiedBadge: boolean;
    id: bigint;
    name: string;
    displayName: string;
  }

  interface MultiGetByUsernameRequest {
    requestedUsername: string;
    hasVerifiedBadge: boolean;
    id: number;
    name: string;
    displayName: string;
  }

  interface AvatarHeadshotEntry {
    targetId: number;
    state: string;
    imageUrl: string;
  }

  interface SuccessfulMultiApiResponse<T> {
    data: T[];
  }
}
