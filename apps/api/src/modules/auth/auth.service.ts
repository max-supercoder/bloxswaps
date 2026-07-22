import {
  PASSPHRASE_LENGTH,
  PASSPHRASE_TTL,
  PASSPHRASE_WORDS,
} from "@api/src/modules/auth/auth.constants";
import { checkImpersonation, DAY_MS } from "@bloxswaps/common";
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

    // Block login only on a tight impersonation match (near-zero false positives) so a real user is
    // never locked out; looser matches are handled in-lobby (block + alert), not here.
    if (
      checkImpersonation(robloxUser.name).isCloseToBotName ||
      checkImpersonation(robloxUser.displayName).isCloseToBotName
    )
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

  // Identify by roblox ID since usernames can change. The name refreshes every login;
  // the avatar is (re)fetched on signup and at most once a day thereafter.
  private async findOrCreateUser(robloxUser: RobloxApi.GetUserResponse) {
    const robloxUserId = robloxUser.id.toString();
    const existing = await this.prisma.user.findUnique({
      where: { robloxUserId },
      select: { profileUpdatedAt: true },
    });

    const stale =
      !existing?.profileUpdatedAt ||
      Date.now() - existing.profileUpdatedAt.getTime() >= DAY_MS;

    // Best-effort avatar refresh — a Roblox hiccup logs and leaves it null rather
    // than blocking login. Skipped when the user was already synced within the day.
    let avatar: Pick<User, "avatarUrl" | "profileUpdatedAt"> | undefined;
    if (stale) {
      let avatarUrl: User["avatarUrl"] = null;
      try {
        avatarUrl = await this.userService.getUserAvatarUrl(robloxUserId);
      } catch (error) {
        this.logger.warn(
          `Failed to fetch avatar for user ${robloxUserId}: ${error}`,
        );
      }
      avatar = { avatarUrl, profileUpdatedAt: new Date() };
    }

    const identity = {
      robloxUsername: robloxUser.name,
      robloxDisplayName: robloxUser.displayName,
      ...avatar,
    };

    return this.prisma.user.upsert({
      where: { robloxUserId },
      create: { robloxUserId, ...identity },
      update: identity,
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
