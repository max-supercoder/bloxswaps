import {
  PASSPHRASE_LENGTH,
  PASSPHRASE_TTL,
  PASSPHRASE_WORDS,
} from "@api/src/modules/auth/auth.constants";
import { DAY_MS, isImpersonatingOfficial } from "@bloxswaps/common";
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

  // Identify by roblox ID since usernames can change. New users get their avatar
  // fetched once; returning users refresh their name (and, once a day, their avatar).
  private async findOrCreateUser(robloxUser: RobloxApi.GetUserResponse) {
    const robloxUserId = robloxUser.id.toString();
    const existing = await this.prisma.user.findUnique({
      where: { robloxUserId },
      select: { id: true, profileUpdatedAt: true },
    });

    if (!existing) return this.createUser(robloxUser);

    return this.refreshUserIdentity(existing, robloxUser);
  }

  private async createUser(robloxUser: RobloxApi.GetUserResponse) {
    const robloxUserId = robloxUser.id.toString();
    const avatarUrl = await this.fetchAvatarBestEffort(robloxUserId);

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

  // Returning users: refresh their (free) name every login, and re-fetch the avatar
  // at most once a day (gated on profileUpdatedAt) so we don't hit Roblox each login.
  private async refreshUserIdentity(
    existing: Pick<User, "id" | "profileUpdatedAt">,
    robloxUser: RobloxApi.GetUserResponse,
  ) {
    const stale =
      !existing.profileUpdatedAt ||
      Date.now() - existing.profileUpdatedAt.getTime() >= DAY_MS;

    const refreshedAvatar = stale
      ? {
          avatarUrl: await this.fetchAvatarBestEffort(robloxUser.id.toString()),
          profileUpdatedAt: new Date(),
        }
      : {};

    return this.prisma.user.update({
      where: { id: existing.id },
      data: {
        robloxUsername: robloxUser.name,
        robloxDisplayName: robloxUser.displayName,
        ...refreshedAvatar,
      },
    });
  }

  // Best-effort avatar fetch — a Roblox hiccup shouldn't block login or signup.
  private async fetchAvatarBestEffort(
    robloxUserId: User["robloxUserId"],
  ): Promise<User["avatarUrl"]> {
    try {
      return await this.userService.getUserAvatarUrl(robloxUserId);
    } catch (error) {
      this.logger.warn(
        `Failed to fetch avatar for user ${robloxUserId}: ${error}`,
      );
      return null;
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
