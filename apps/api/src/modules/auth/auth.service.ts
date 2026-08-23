import { createHash, randomBytes } from "node:crypto";
import {
  CHALLENGE_BOT_SELECT,
  FRIEND_CHALLENGE_BOT_COUNT,
  FRIEND_CHALLENGE_TTL,
  PASSPHRASE_LENGTH,
  PASSPHRASE_TTL,
  PASSPHRASE_WORDS,
  REFRESH_TOKEN_TTL_MS,
} from "@api/src/modules/auth/auth.constants";
import type {
  AuthTokens,
  ChallengeBot,
} from "@api/src/modules/auth/auth.types";
import {
  checkImpersonation,
  DAY_MS,
  type JwtPayload,
  type RefreshSession,
} from "@bloxswaps/common";
import type { User } from "@bloxswaps/database";
import { PrismaService, RedisService } from "@bloxswaps/nest";
import { RobloxClient } from "@bloxswaps/roblox";
import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { addMilliseconds } from "date-fns";
import { UserService } from "../user/user.service";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private jwtService: JwtService,
    private redis: RedisService,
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

  async createFriendChallenge(robloxUsername: User["robloxUsername"]) {
    const robloxUser =
      await this.userService.getPartialRobloxUserByUsername(robloxUsername);
    const botsToFriend = await this.pickBotsToFriend(robloxUser.id);

    const robloxUserId = robloxUser.id.toString();
    const linkBots = { create: botsToFriend.map(({ id }) => ({ botId: id })) };
    await this.prisma.friendRequestChallenge.upsert({
      where: { robloxUserId },
      update: { createdAt: new Date(), bots: { deleteMany: {}, ...linkBots } },
      create: { robloxUserId, bots: linkBots },
    });

    // Cookies are joined in to read each bot's friendship state - they must never reach the response
    return {
      bots: botsToFriend.map(({ id, name, image }) => ({ id, name, image })),
    };
  }

  async verifyPassphraseLogin(
    robloxUsername: User["robloxUsername"],
  ): Promise<AuthTokens> {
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

    this.blockImpersonators(robloxUser);

    // Check that their bio includes the passphrase we previously granted
    if (!robloxUser.description.includes(passphrase.passphrase))
      throw new UnauthorizedException(
        "Login failed. Check that the passphrase is in your bio",
      );

    const user = await this.findOrCreateUser(robloxUser);
    return this.getTokens(user.id);
  }

  async verifyFriendChallengeLogin(
    robloxUsername: User["robloxUsername"],
  ): Promise<AuthTokens> {
    // The partial lookup skips the profile read, which restricted accounts cannot serve
    const robloxUser =
      await this.userService.getPartialRobloxUserByUsername(robloxUsername);
    this.blockImpersonators(robloxUser);
    await this.verifyFriendChallenge(robloxUser.id.toString());
    const user = await this.findOrCreateUser(robloxUser);
    return this.getTokens(user.id);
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

    // Either state can only come from a request sent for this challenge, since every bot was NotFriends when it was issued - the lobby bots accept requests from users mid-trade
    const requestPerBot = bots.map(({ id }, index) => ({
      id,
      received:
        statuses[index] === "RequestReceived" || statuses[index] === "Friends",
    }));
    if (requestPerBot.some(({ received }) => !received))
      throw new UnauthorizedException({
        message: "Send a friend request to every bot, then try again",
        bots: requestPerBot,
      });

    await this.prisma.friendRequestChallenge.delete({
      where: { robloxUserId },
    });

    // Fire and forget - the roblox client sets no timeout, so awaiting this could hold a login that already passed open indefinitely, and the bot's daily sweep declines whatever is left
    void Promise.all(
      bots.map(async (bot) => {
        try {
          await this.roblox.declineFriendRequest(
            Number(robloxUserId),
            this.requireCookie(bot),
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
   * Random bots not already friends with the user, which is what makes a friendship found at verify
   * time necessarily new. Read-only: the endpoint is public, so it must never unfriend anyone.
   */
  private async pickBotsToFriend(robloxUserId: number) {
    const candidates = await this.prisma.bot.findMany({
      where: { enabled: true, cookie: { some: {} } },
      select: CHALLENGE_BOT_SELECT,
    });

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    const picked: ChallengeBot[] = [];
    for (
      let i = 0;
      i < candidates.length && picked.length < FRIEND_CHALLENGE_BOT_COUNT;
      i += FRIEND_CHALLENGE_BOT_COUNT
    ) {
      // A candidate we cannot read is dropped rather than handed to the user - its cookie has to answer again at verify time
      const batch = candidates.slice(i, i + FRIEND_CHALLENGE_BOT_COUNT);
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
      picked.push(
        ...batch.filter((_, index) => statuses[index] === "NotFriends"),
      );
    }

    if (picked.length < FRIEND_CHALLENGE_BOT_COUNT)
      throw new InternalServerErrorException(
        "Not enough bots are available to verify your account right now",
      );

    return picked.slice(0, FRIEND_CHALLENGE_BOT_COUNT);
  }

  private async getFriendshipStatus(bot: ChallengeBot, robloxUserId: number) {
    const [status] = await this.roblox.getFriendStatuses(
      Number(bot.id),
      [robloxUserId],
      this.requireCookie(bot),
    );
    return status?.status;
  }

  // The challenge stores a bot, not a cookie, so the one it had when picked can be rotated away
  private requireCookie(bot: ChallengeBot) {
    const cookie = bot.cookie[0]?.cookie;
    if (!cookie) throw new Error(`Bot ${bot.name} has no cookie`);
    return cookie;
  }

  // Block login only on a tight impersonation match (near-zero false positives) so a real user is
  // never locked out; looser matches are handled in-lobby (block + alert), not here.
  private blockImpersonators(robloxUser: RobloxApi.RobloxIdentity) {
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
  private async findOrCreateUser(
    robloxUser: RobloxApi.RobloxIdentity,
  ): Promise<User> {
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

  // Resolves the refresh cookie to its session without spending it, so a server render can
  // identify the user without triggering the rotation a full refresh would
  async getRefreshSession(refreshToken: string): Promise<RefreshSession> {
    const session = await this.redis.getRefreshSession(
      this.hashRefreshToken(refreshToken),
    );
    if (!session) throw new UnauthorizedException("Session expired");

    return session;
  }

  async logout(refreshToken: string) {
    const tokenHash = this.hashRefreshToken(refreshToken);
    await this.redis.deleteRefreshToken(tokenHash);
  }

  /**
   * Generate an access token for a user
   * @param user User the token identifies
   * @returns Access token
   */
  private getAccessToken(user: User) {
    const payload: Partial<JwtPayload> = {
      sub: user.id,
      robloxUserId: user.robloxUserId,
      roles: user.roles,
      robloxUsername: user.robloxUsername,
      robloxDisplayName: user.robloxDisplayName,
      avatarUrl: user.avatarUrl,
    };

    return this.jwtService.signAsync(payload);
  }

  /**
   * Generate a refresh token for a user, add it to redis
   * @param user User whose session is cached beside the token
   * @returns Refresh token
   */
  private async getRefreshToken(user: User) {
    const refreshToken = randomBytes(64).toString("hex");
    const tokenHash = this.hashRefreshToken(refreshToken);

    const session: RefreshSession = {
      id: user.id,
      robloxUserId: user.robloxUserId,
      robloxUsername: user.robloxUsername,
      robloxDisplayName: user.robloxDisplayName,
      avatarUrl: user.avatarUrl,
      roles: user.roles,
    };

    await this.redis.setRefreshToken(tokenHash, session, REFRESH_TOKEN_TTL_MS);

    return refreshToken;
  }

  /**
   * Refresh a user's access token and rotate their refresh token
   * @param refreshToken User's refresh token
   * @returns Access and refresh tokens
   */
  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    const tokenHash = this.hashRefreshToken(refreshToken);

    const session = await this.redis.getRefreshSession(tokenHash);
    // If the hashed refresh token doesn't exist in redis, the session never existed or has expired
    if (!session) throw new UnauthorizedException("Session expired");
    // This token exists, so it is a valid refresh token, so we can delete it and give them new tokens
    await this.redis.deleteRefreshToken(tokenHash);
    return this.getTokens(session.id);
  }

  /**
   * Get new access and refresh tokens for a user
   * @param userId User's id
   * @returns Access and refresh tokens
   */
  private async getTokens(userId: User["id"]): Promise<AuthTokens> {
    // Read once and hand the user to both - the refresh session caches the same fields the access
    // token carries, and re-reading for each would double the query
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) throw new NotFoundException(`User ${userId} not found`);

    const [accessToken, refreshToken] = await Promise.all([
      this.getAccessToken(user),
      this.getRefreshToken(user),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }

  /**
   * Hash a refresh token for storage or comparison with a stored refresh token
   * @param refreshToken Refresh token
   * @returns Hashed refresh token
   */
  private hashRefreshToken(refreshToken: string) {
    return createHash("sha256").update(refreshToken).digest("hex");
  }
}
