import {
  ROBLOX_USER_ID_LOOKUP_ENDPOINT,
  ROBLOX_USERNAME_LOOKUP_ENDPOINT,
} from '@api/src/constants/endpoints.constants';
import { SiteBalanceTransactionReason, User } from '@bloxswaps/database';
import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UserService {
  private USERS_API_PROXY_HEADERS = {
    hostname: 'users.roblox.com',
    proxykey: this.configService.get('PROXY_KEY'),
    'x-country': 'ca',
  };

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService
  ) {}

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
      headers: this.USERS_API_PROXY_HEADERS,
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
    const response = await fetch(ROBLOX_USER_ID_LOOKUP_ENDPOINT + robloxId, {
      headers: this.USERS_API_PROXY_HEADERS,
    });

    this.checkForUserFetchError(response);

    return await response.json();
  }

  async getUserByRobloxUsername(robloxUsername: User['robloxUsername']): Promise<User> {
    const user = await this.prisma.user.findFirst({
      where: {
        robloxUsername: {
          equals: robloxUsername,
          mode: 'insensitive',
        },
      },
    });

    if (!user) throw new NotFoundException('User not found');

    return user;
  }

  async incrementUserBalance(userId: string, siteBalanceDifference: Decimal) {
    return await this.prisma.$transaction(async (tx) => {
      const roundedSiteBalanceDifference = siteBalanceDifference.toDecimalPlaces(
        2,
        Decimal.ROUND_HALF_UP
      );

      const user = await tx.user.update({
        where: {
          id: userId,
        },
        data: {
          siteBalance: {
            increment: roundedSiteBalanceDifference,
          },
        },
      });

      await tx.siteBalanceTransaction.create({
        data: {
          userId,
          amount: roundedSiteBalanceDifference,
          startingSiteBalance: user.siteBalance.minus(roundedSiteBalanceDifference),
          endingSiteBalance: user.siteBalance,
          reason: SiteBalanceTransactionReason.ADMIN,
        },
      });

      return user;
    });
  }

  async incrementUserBalanceByRobloxUsername(
    robloxUsername: User['robloxUsername'],
    siteBalanceDifference: Decimal
  ) {
    const userId = (await this.getUserByRobloxUsername(robloxUsername)).id;
    return await this.incrementUserBalance(userId, siteBalanceDifference);
  }

  async getUserSiteBalance(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: {
        id: userId,
      },
      select: {
        siteBalance: true,
      },
    });

    return user.siteBalance;
  }

  async userIsBanned(userId: User['id']) {
    return !!(await this.prisma.ban.findFirst({ where: { userId } }));
  }

  async banUser(robloxUserName: User['robloxUsername'], reason?: string) {
    try {
      const user = await this.getUserByRobloxUsername(robloxUserName);
      return await this.prisma.ban.upsert({
        where: { userId: user.id },
        update: { reason },
        create: {
          user: { connect: { id: user.id } },
          reason,
        },
      });
    } catch {
      throw new BadRequestException('Could not find user');
    }
  }

  async userHasImportedInventory(userId: User['id']) {
    return !!(await this.prisma.inventoryRequest.findFirst({
      where: { userId, completedAt: { not: null } },
    }));
  }

  async unbanUser(robloxUserName: User['robloxUsername']) {
    try {
      const user = await this.getUserByRobloxUsername(robloxUserName);
      // Use deleteMany as it does not throw if no records exist, that is won't throw if the user not banned
      await this.prisma.ban.deleteMany({
        where: { userId: user.id },
      });
    } catch {
      throw new BadRequestException('Could not find user');
    }
  }

  private checkForUserFetchError(response: Response) {
    if (!response.ok)
      throw new InternalServerErrorException('Could not get user details from Roblox');
  }
}
