import {
  PASSPHRASE_LENGTH,
  PASSPHRASE_TTL,
  PASSPHRASE_WORDS,
} from "@api/src/modules/auth/auth.constants";
import { isImpersonatingOfficial } from "@bloxswaps/common";
import type { User } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { addMilliseconds } from "date-fns";
import { UserService } from "../user/user.service";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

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
    )
      throw new UnauthorizedException(
        "Passphrase has expired or doesn't exist",
      );

    const robloxUser =
      await this.userService.getRobloxUserByUsername(robloxUsername);

    // Block accounts whose name or display name impersonates an official BloxSwaps account
    if (isImpersonatingOfficial(robloxUser.name, robloxUser.displayName))
      throw new ForbiddenException(
        "This account name impersonates an official BloxSwaps account and cannot be used to log in.",
      );

    const user = await this.findOrCreateUser(robloxUser);

    // Check that their bio includes the passphrase we previously granted
    if (!robloxUser.description.includes(passphrase.passphrase))
      throw new UnauthorizedException(
        "Login failed. Check that the passphrase is in your bio",
      );

    return user;
  }

  // Identify by roblox ID since usernames can change. Returning users just
  // refresh their name; new users are created with their avatar fetched once.
  private async findOrCreateUser(robloxUser: RobloxApi.GetUserResponse) {
    const robloxUserId = robloxUser.id.toString();
    const existing = await this.prisma.user.findUnique({
      where: { robloxUserId },
      select: { id: true },
    });

    if (existing)
      return this.prisma.user.update({
        where: { robloxUserId },
        data: {
          robloxUsername: robloxUser.name,
          robloxDisplayName: robloxUser.displayName,
        },
      });

    return this.createUser(robloxUser);
  }

  private async createUser(robloxUser: RobloxApi.GetUserResponse) {
    const robloxUserId = robloxUser.id.toString();

    let avatarUrl: User["avatarUrl"] = null;
    try {
      avatarUrl = await this.userService.getUserAvatarUrl(robloxUserId);
    } catch (error) {
      // Avatar is best-effort on signup — log and proceed so a Roblox hiccup can't block account creation.
      this.logger.warn(
        `Failed to fetch avatar for new user ${robloxUserId}: ${error}`,
      );
    }

    return this.prisma.user.create({
      data: {
        robloxUserId,
        robloxUsername: robloxUser.name,
        robloxDisplayName: robloxUser.displayName,
        avatarUrl,
        profileUpdatedAt: new Date(),
      },
    });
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
