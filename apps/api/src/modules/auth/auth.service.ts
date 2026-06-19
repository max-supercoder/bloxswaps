import {
  PASSPHRASE_LENGTH,
  PASSPHRASE_TTL,
  PASSPHRASE_WORDS,
} from "@api/src/modules/auth/auth.constants";
import { isImpersonatingOfficial } from "@bloxswaps/common";
import { User } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";
import { addMilliseconds } from "date-fns";
import { UserService } from "../user/user.service";

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private userService: UserService,
  ) {}

  async createPassphrase(robloxUsername: User["robloxUsername"]) {
    try {
      const passphrase = this.generatePassphrase();

      // If the user has an existing passphrase, replace it, otherwise give them a new one
      await this.prisma.passphrase.upsert({
        where: {
          username: robloxUsername,
        },
        update: {
          passphrase,
          createdAt: new Date(),
        },
        create: {
          username: robloxUsername,
          passphrase,
        },
      });

      return {
        passphrase,
      };
    } catch (_e) {
      throw new InternalServerErrorException(
        "An error occurred generating your passphrase",
      );
    }
  }

  async verifyLogin(robloxUsername: User["robloxUsername"]) {
    // Get their passphrase and check if it is expired
    const passphrase = await this.prisma.passphrase.findUnique({
      where: {
        username: robloxUsername,
      },
    });

    // Check that the passphrase exists, and if so hasn't expired
    if (
      !passphrase ||
      new Date() > addMilliseconds(passphrase.createdAt, PASSPHRASE_TTL)
    ) {
      throw new UnauthorizedException(
        "Passphrase has expired or doesn't exist",
      );
    }

    const robloxUser =
      await this.userService.getRobloxUserByUsername(robloxUsername);

    // Block accounts whose name or display name impersonates an official BloxSwaps account
    if (isImpersonatingOfficial(robloxUser.name, robloxUser.displayName)) {
      throw new ForbiddenException(
        "This account name impersonates an official BloxSwaps account and cannot be used to log in.",
      );
    }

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
      throw new UnauthorizedException(
        "Login failed. Check that the passphrase is in your bio",
      );
    }
  }

  // Generate a sequence of random words to use for login verification
  private generatePassphrase(
    words: string[] = PASSPHRASE_WORDS,
    count: number = PASSPHRASE_LENGTH,
  ) {
    const shuffled = [...words];

    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(Math.random() * (shuffled.length - i));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, count).join(" ");
  }
}
