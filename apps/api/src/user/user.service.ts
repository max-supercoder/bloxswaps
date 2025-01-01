import { AuthService } from '@api/src/auth/auth.service';
import { User } from '@api/src/entities/user.entity';
import {
  handleSendData,
  handleSendFallbackError,
  handleSendNotFound,
  handleSendWrittenData,
} from '@api/src/helper/responder';
import { PrismaService } from '@api/src/prisma/prisma.service';
import { Injectable } from '@nestjs/common';

type RobloxResponse = {
  needSetup: string;
  accessToken: string;
  robloxUsername: string;
};

export type TokenResponse = {
  code: number;
  data: string;
};
@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService
  ) {}

  async handleRobloxOAuth({
    robloxUserId,
    robloxUsername,
    avatar,
    // metadata //todo: user metadata -> browser and ip
  }: {
    robloxUserId: number;
    robloxUsername: string;
    avatar?: string;
    // metadata: UserMetadata;
  }) {
    const user = await this.prisma.user.findFirst({
      where: { robloxId: robloxUserId.toString() },
    });

    if (!user) {
      await this.prisma.user.create({
        data: {
          robloxId: robloxUserId.toString(),
          name: robloxUsername,
          rank: 0,
          avatar,
        },
      });
      const accessToken: string | TokenResponse =
        await this.authService.handleCreateRobloxOAuthAccessToken(
          robloxUserId.toString(),
          robloxUsername,
          '0'
        );
      if (typeof accessToken !== 'string' && accessToken.code) {
        return accessToken;
      }

      //@ts-ignore
      return await handleSendData('Success', { needSetup: 'true', accessToken, robloxUsername });
    } else if (user.avatar !== avatar) {
      await this.prisma.user.update({
        where: { robloxId: robloxUserId.toString() },
        data: { avatar },
      });
    }
    const accessToken = await this.authService.handleCreateRobloxOAuthAccessToken(
      user.robloxId,
      user.name,
      user.rank.toString()
    );
    //if this is not a successful response
    if (typeof accessToken !== 'string' && accessToken.code) {
      return accessToken;
    }

    //@ts-ignore
    return await handleSendData('Success', {
      needSetup: 'false',
      accessToken,
      robloxUsername: user.name,
    });
  }

  async handleGetBalance(user: User) {
    try {
      const userRecord = await this.prisma.user.findFirst({
        where: { robloxId: user.robloxId },
      });
      if (!userRecord) {
        return await handleSendNotFound('User not found');
      }
      return userRecord.balance;
    } catch (e) {
      console.log('Error fetching balance', e);
      return await handleSendFallbackError(e, 'Error fetching balance');
    }
  }
  async handleCreateOrUpdateBalance(balance: number, user: User) {
    try {
      const userRecord = await this.prisma.user.findFirst({
        where: { robloxId: user.robloxId },
      });
      if (!userRecord) {
        return await handleSendNotFound('User not found');
      }
      const updatedUser = await this.prisma.user.update({
        where: { robloxId: user.robloxId },
        data: { balance },
      });
      return await handleSendWrittenData('Balance updated', updatedUser);
    } catch (e) {
      console.log('Error updating balance', e);
      return await handleSendFallbackError(e, 'Error updating balance');
    }
  }

  async findOne(id: string) {
    try {
      const user = await this.prisma.user.findFirst({
        where: { robloxId: id },
      });
      if (!user) {
        return await handleSendNotFound('User not found');
      }
      return await handleSendData('User found', user);
    } catch (e) {
      console.log('Error finding user', e);
      return await handleSendFallbackError(e, 'Error finding user');
    }
  }
}
