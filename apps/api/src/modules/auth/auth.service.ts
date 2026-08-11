import {
  FRIEND_CHALLENGE_BOT_COUNT,
  FRIEND_CHALLENGE_TTL,
  PASSPHRASE_LENGTH,
  PASSPHRASE_TTL,
  PASSPHRASE_WORDS,
} from "@api/src/modules/auth/auth.constants";
import { checkImpersonation, DAY_MS, LoginMethod } from "@bloxswaps/common";
import { Prisma, type User } from "@bloxswaps/database";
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

// What a login challenge needs of a bot: what to show the user, plus the cookie its friendship calls
// are made with. Shared by both queries so the shape is stated once and the cookie never leaves here.
const CHALLENGE_BOT_SELECT = {
  id: true,
  name: true,
  image: true,
  cookie: { take: 1, select: { cookie: true } },
} satisfies Prisma.BotSelect;

type ChallengeBot = Prisma.BotGetPayload<{
  select: typeof CHALLENGE_BOT_SELECT;
}>;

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
   * Pick the bots a user has to friend. They are chosen from those with no standing relationship
   * with the account, so a friendship found at verify time can only be one made for this challenge.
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

    // Cookies are joined in to read each bot's friendship state — they must never reach the response.
    return { bots: bots.map(({ id, name, image }) => ({ id, name, image })) };
  }

  async verifyLogin(
    robloxUsername: User["robloxUsername"],
    loginMethod: LoginMethod = LoginMethod.Passphrase,
  ) {
    if (loginMethod === LoginMethod.FriendRequest) {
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
      include: { bots: { include: { bot: { select: CHALLENGE_BOT_SELECT } } } },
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
      bots.map((bot) =>
        this.getFriendshipStatus(bot, Number(robloxUserId)).catch((error) => {
          this.logger.warn(`Bot ${bot.name} could not be checked: ${error}`);
          return undefined;
        }),
      ),
    );

    // Every bot was NotFriends when the challenge was issued, so either state can only have come
    // from a request the user sent for it — the lobby bots accept requests from users mid-trade.
    // Reported per bot so the modal can tick the ones that landed rather than restate the list.
    const received = bots.map(({ id }, index) => ({
      id,
      received:
        statuses[index] === "RequestReceived" || statuses[index] === "Friends",
    }));
    if (received.some((bot) => !bot.received))
      throw new UnauthorizedException({
        message: "Send a friend request to every bot, then try again",
        bots: received,
      });

    await this.prisma.friendRequestChallenge.delete({
      where: { robloxUserId },
    });

    // Tidying up the requests must not fail a login that already passed — the bot's daily sweep
    // declines whatever is left behind anyway.
    await Promise.all(
      bots.map(async (bot) => {
        try {
          await this.roblox.declineFriendRequest(
            Number(robloxUserId),
            this.cookieOf(bot),
          );
        } catch (error) {
          this.logger.warn(
            `Failed to decline the login request on ${bot.name}: ${error}`,
          );
        }
      }),
    );
  }

  /**
   * Random bots with no standing relationship with the user. Starting from "not friends" is what
   * makes a friendship found at verify time necessarily new, and it keeps this path read-only —
   * the endpoint is public and takes any username, so it must never be able to unfriend anyone.
   */
  private async pickChallengeBots(robloxUserId: number) {
    const pool = await this.prisma.bot.findMany({
      where: { enabled: true, cookie: { some: {} } },
      select: CHALLENGE_BOT_SELECT,
    });

    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const chosen: ChallengeBot[] = [];
    for (
      let i = 0;
      i < pool.length && chosen.length < FRIEND_CHALLENGE_BOT_COUNT;
      i += FRIEND_CHALLENGE_BOT_COUNT
    ) {
      // A dead cookie answers nothing, and the same cookie has to answer again at verify time,
      // so a candidate we cannot read is dropped rather than handed to the user.
      const batch = pool.slice(i, i + FRIEND_CHALLENGE_BOT_COUNT);
      const statuses = await Promise.all(
        batch.map((bot) =>
          this.getFriendshipStatus(bot, robloxUserId).catch((error) => {
            this.logger.warn(
              `Skipping bot ${bot.name} for a login challenge: ${error}`,
            );
            return undefined;
          }),
        ),
      );
      chosen.push(
        ...batch.filter((_, index) => statuses[index] === "NotFriends"),
      );
    }

    if (chosen.length < FRIEND_CHALLENGE_BOT_COUNT)
      throw new InternalServerErrorException(
        "Not enough bots are available to verify your account right now",
      );

    return chosen.slice(0, FRIEND_CHALLENGE_BOT_COUNT);
  }

  private async getFriendshipStatus(bot: ChallengeBot, robloxUserId: number) {
    const [status] = await this.roblox.getFriendStatuses(
      Number(bot.id),
      [robloxUserId],
      this.cookieOf(bot),
    );
    return status?.status;
  }

  // The challenge stores a bot, not a cookie, so the one it had when picked can be rotated away.
  private cookieOf(bot: ChallengeBot) {
    const cookie = bot.cookie[0]?.cookie;
    if (!cookie) throw new Error(`Bot ${bot.name} has no cookie`);
    return cookie;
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
