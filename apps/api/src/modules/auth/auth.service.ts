import {
  PASSPHRASE_LENGTH,
  PASSPHRASE_TTL,
  PASSPHRASE_WORDS,
} from '@api/src/constants/auth.constants';
import { User } from '@bloxswaps/database';
import { Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { addMilliseconds } from 'date-fns';
import { PrismaService } from '../prisma/prisma.service';
import { UserService } from '../user/user.service';
import { UsernameDto } from './dto/username.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private userService: UserService
  ) {}

  async createPassphrase({ username }: UsernameDto) {
    try {
      const passphrase = this.generatePassphrase();

      // If the user has an existing passphrase, replace it, otherwise give them a new one
      await this.prisma.passphrase.upsert({
        where: {
          username,
        },
        update: {
          passphrase,
          createdAt: new Date(),
        },
        create: {
          username,
          passphrase,
        },
      });

      return {
        passphrase,
      };
    } catch (e) {
      throw new InternalServerErrorException('An error occurred generating your passphrase');
    }
  }

  async verifyLogin({ username }: UsernameDto) {
    // Get their passphrase and check if it is expired
    const passphrase = await this.prisma.passphrase.findUnique({
      where: {
        username,
      },
    });

    // Check that the passphrase exists, and if so hasn't expired
    if (!passphrase || new Date() > addMilliseconds(passphrase.createdAt, PASSPHRASE_TTL)) {
      throw new UnauthorizedException("Passphrase has expired or doesn't exist");
    }

    const robloxUser = await this.userService.getRobloxUserByUsername(username);

    // Check if user exists in the db / has logged in with us before. Must identify by roblox ID as username can change.
    // If not found, create a user with the given roblox user id
    const user = await this.prisma.user.upsert({
      where: {
        robloxUserId: robloxUser.id.toString(),
      },
      update: {
        robloxUsername: robloxUser.name,
        robloxDisplayName: robloxUser.displayName,
      },
      create: {
        robloxUserId: robloxUser.id.toString(),
        robloxUsername: robloxUser.name,
        robloxDisplayName: robloxUser.displayName,
      },
    });

    // Check that their bio includes the passphrase we previously granted
    if (robloxUser.description.includes(passphrase.passphrase)) {
      return user;
    } else {
      throw new UnauthorizedException('Login failed. Check that the passphrase is in your bio');
    }
  }

  // Get the latest user data from the database
  async getUserById(userId: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
  }

  // Generate a sequence of random words to use for login verification
  private generatePassphrase(
    words: string[] = PASSPHRASE_WORDS,
    count: number = PASSPHRASE_LENGTH
  ) {
    const shuffled = [...words];

    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(Math.random() * (shuffled.length - i));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, count).join(' ');
  }
}
