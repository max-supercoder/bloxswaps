import {
  FRIEND_CHALLENGE_BOT_COUNT,
  FRIEND_CHALLENGE_TTL,
  PASSPHRASE_LENGTH,
  PASSPHRASE_TTL,
  PASSPHRASE_WORDS,
} from "@api/src/modules/auth/auth.constants";
import { checkImpersonation, DAY_MS } from "@bloxswaps/common";
import type { Bot, BotCookie, User } from "@bloxswaps/database";
import { LOGIN_METHOD, type LoginMethod } from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import { RobloxClient } from "@bloxswaps/roblox";
import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { addMilliseconds } from "date-fns";
import { UserService } from "../user/user.service";

// A challenge bot carries the cookie the friendship calls are made with, so it never leaves the service.
type ChallengeBot = Pick<Bot, "id" | "name"> & {
  cookie: Pick<BotCookie, "cookie">[];
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private userService: UserService,
    private roblox: RobloxClient,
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

  /**
   * Pick the bots a user has to friend and clear whatever already stands between them, so that a
   * pending request at verify time can only be one they sent for this challenge.
   */
  async createFriendChallenge(robloxUsername: User["robloxUsername"]) {
    const robloxUser =
      await this.userService.getPartialRobloxUserByUsername(robloxUsername);
    const bots = await this.pickChallengeBots(robloxUser.id);

    const robloxUserId = robloxUser.id.toString();
    const bot = { create: bots.map(({ id }) => ({ botId: id })) };
    await this.prisma.friendRequestChallenge.upsert({
      where: { robloxUserId },
      update: { createdAt: new Date(), bots: { deleteMany: {}, ...bot } },
      create: { robloxUserId, bots: bot },
    });

    // Cookies are only joined in to clear the slate above — they must never reach the response.
    return { bots: bots.map(({ id, name, image }) => ({ id, name, image })) };
  }

  async verifyLogin(
    robloxUsername: User["robloxUsername"],
    loginMethod: LoginMethod = LOGIN_METHOD.Passphrase,
  ) {
    if (loginMethod === LOGIN_METHOD.FriendRequest) {
      // The partial lookup skips the profile read, which restricted accounts cannot serve
      const robloxUser =
        await this.userService.getPartialRobloxUserByUsername(robloxUsername);
      this.checkNotImpersonator(robloxUser);
      await this.verifyFriendChallenge(robloxUser.id.toString());
      return this.findOrCreateUser(robloxUser);
    }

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

    this.checkNotImpersonator(robloxUser);

    // Check that their bio includes the passphrase we previously granted
    if (!robloxUser.description.includes(passphrase.passphrase))
      throw new UnauthorizedException(
        "Login failed. Check that the passphrase is in your bio",
      );

    return this.findOrCreateUser(robloxUser);
  }

  private async verifyFriendChallenge(robloxUserId: User["robloxUserId"]) {
    const challenge = await this.prisma.friendRequestChallenge.findUnique({
      where: { robloxUserId },
      include: {
        bots: {
          include: {
            bot: {
              select: {
                id: true,
                name: true,
                cookie: { take: 1, select: { cookie: true } },
              },
            },
          },
        },
      },
    });

    if (
      !challenge ||
      new Date() > addMilliseconds(challenge.createdAt, FRIEND_CHALLENGE_TTL)
    )
      throw new UnauthorizedException(
        "Friend request challenge has expired or doesn't exist",
      );

    const bots = challenge.bots.map(({ bot }) => bot);
    const statuses = await Promise.all(
      bots.map((bot) => this.getFriendshipStatus(bot, Number(robloxUserId))),
    );

    const missing = bots.filter(
      (_, index) => statuses[index] !== "RequestReceived",
    );
    if (missing.length > 0)
      throw new UnauthorizedException(
        `Login failed. Send a friend request to ${missing.map(({ name }) => name).join(", ")}`,
      );

    // Spend the challenge and drop the requests it asked for so neither can be reused
    await this.prisma.friendRequestChallenge.delete({
      where: { robloxUserId },
    });
    await Promise.all(
      bots.map((bot) =>
        this.roblox.declineFriendRequest(
          Number(robloxUserId),
          bot.cookie[0].cookie,
        ),
      ),
    );
  }

  /**
   * Random bots whose slate we managed to clear. A bot's cookie can be dead, and the same cookie has
   * to answer again at verify time, so a candidate that fails here is dropped for a working one
   * rather than handed to the user as a bot they can never satisfy.
   */
  private async pickChallengeBots(robloxUserId: number) {
    const pool = await this.prisma.bot.findMany({
      where: { enabled: true, cookie: { some: {} } },
      select: {
        id: true,
        name: true,
        image: true,
        cookie: { take: 1, select: { cookie: true } },
      },
    });

    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const chosen: typeof pool = [];
    for (
      let i = 0;
      i < pool.length && chosen.length < FRIEND_CHALLENGE_BOT_COUNT;
      i += FRIEND_CHALLENGE_BOT_COUNT
    ) {
      const cleared = await Promise.all(
        pool.slice(i, i + FRIEND_CHALLENGE_BOT_COUNT).map((bot) =>
          this.clearFriendship(bot, robloxUserId)
            .then(() => bot)
            .catch((error) => {
              this.logger.warn(
                `Skipping bot ${bot.name} for a login challenge: ${error}`,
              );
              return null;
            }),
        ),
      );
      chosen.push(...cleared.filter((bot) => bot !== null));
    }

    if (chosen.length < FRIEND_CHALLENGE_BOT_COUNT)
      throw new InternalServerErrorException(
        "Not enough bots are available to verify your account right now",
      );

    return chosen.slice(0, FRIEND_CHALLENGE_BOT_COUNT);
  }

  private async clearFriendship(bot: ChallengeBot, robloxUserId: number) {
    const status = await this.getFriendshipStatus(bot, robloxUserId);
    const cookie = bot.cookie[0].cookie;

    // Either would satisfy the challenge without the user lifting a finger
    if (status === "RequestReceived")
      await this.roblox.declineFriendRequest(robloxUserId, cookie);
    if (status === "Friends")
      await this.roblox.removeFriend(robloxUserId, cookie);
  }

  private async getFriendshipStatus(bot: ChallengeBot, robloxUserId: number) {
    const [status] = await this.roblox.getFriendStatuses(
      Number(bot.id),
      [robloxUserId],
      bot.cookie[0].cookie,
    );
    return status?.status;
  }

  // Block login only on a tight impersonation match (near-zero false positives) so a real user is
  // never locked out; looser matches are handled in-lobby (block + alert), not here.
  private checkNotImpersonator(robloxUser: RobloxApi.RobloxIdentity) {
    if (
      checkImpersonation(robloxUser.name).isCloseToBotName ||
      checkImpersonation(robloxUser.displayName).isCloseToBotName
    )
      throw new ForbiddenException(
        "This account name impersonates an official BloxSwaps account and cannot be used to log in.",
      );
  }

  // Identify by roblox ID since usernames can change. The name refreshes every login;
  // the avatar is (re)fetched on signup and at most once a day thereafter.
  private async findOrCreateUser(robloxUser: RobloxApi.RobloxIdentity) {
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
