import {
  ROBLOX_USER_ID_LOOKUP_ENDPOINT,
  ROBLOX_USERNAME_LOOKUP_ENDPOINT,
} from '@api/src/constants/endpoints.constants';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UserService {
  constructor(private prisma: PrismaService) {}
  async getRobloxUserByUsername(username: string): Promise<RobloxApi.GetUserResponse> {
    // Have to do double calls because the first endpoint does not return all user details (description, created,  etc.)
    const partialUser = await this.getPartialRobloxUserByUsername(username);
    return this.getRobloxUserByUserId(partialUser.id);
  }

  async getPartialRobloxUserByUsername(
    username: string
  ): Promise<RobloxApi.MultiGetByUsernameRequest> {
    const response = await fetch(ROBLOX_USERNAME_LOOKUP_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({
        usernames: [username],
      }),
    });

    this.checkForUserFetchError(response);

    const result: RobloxApi.SuccessfulMultiApiResponse<RobloxApi.MultiGetByUsernameRequest> =
      await response.json();

    return result.data[0];
  }

  async getRobloxUserByUserId(robloxId: number): Promise<RobloxApi.GetUserResponse> {
    const response = await fetch(ROBLOX_USER_ID_LOOKUP_ENDPOINT + robloxId);

    this.checkForUserFetchError(response);

    return await response.json();
  }

  async getUserSiteBalance(userId: string) {
    try {
      const user = await this.prisma.user.findUniqueOrThrow({
        where: {
          id: userId,
        },
        select: {
          siteBalance: true,
        },
      });

      return user.siteBalance;
    } catch {
      throw new InternalServerErrorException('Could not get user site balance');
    }
  }

  private checkForUserFetchError(response: Response) {
    if (!response.ok) {
      throw new InternalServerErrorException('Could not get user details from Roblox');
    }
  }
}
