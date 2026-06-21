import { DAY_MS } from "@bloxswaps/common";
import type { User } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { RobloxClient } from "@bloxswaps/roblox";
import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly roblox: RobloxClient,
  ) {}

  /**
   * Get a user by their Roblox username
   * @param robloxUsername - The Roblox username of the user to get
   * @returns The user object if found, otherwise null
   */
  async getUser(robloxUsername: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        robloxUsername: {
          equals: robloxUsername,
        },
      },
      select: {
        id: true,
        robloxUserId: true,
        robloxUsername: true,
        robloxDisplayName: true,
        profileUpdatedAt: true,
        roles: true,
      },
    });
    return user || null;
  }

  // Refresh stored identity (username/displayName/avatar) from Roblox at most once
  // per day. Best-effort — callers invoke it fire-and-forget.
  async syncUserIdentityIfStale(
    user: Pick<User, "robloxUserId" | "profileUpdatedAt">,
    playerId: number,
    username: User["robloxUsername"],
    displayName: User["robloxDisplayName"],
  ): Promise<void> {
    if (
      user.profileUpdatedAt &&
      Date.now() - user.profileUpdatedAt.getTime() < DAY_MS
    )
      return;

    const headshots = await this.roblox.getUserHeadshots([playerId]);

    await this.prisma.user.update({
      where: { robloxUserId: user.robloxUserId },
      data: {
        robloxUsername: username,
        robloxDisplayName: displayName,
        avatarUrl: headshots.get(playerId) ?? null,
        profileUpdatedAt: new Date(),
      },
    });
  }

  /**
   * Check if a user is an admin
   * @param robloxUserId - The Roblox ID of the user to check
   * @returns True if user is an admin, false otherwise
   */
  async isAdmin(robloxUserId: string): Promise<boolean> {
    try {
      const user = await this.prisma.user.findUnique({
        where: {
          robloxUserId,
        },
        select: {
          roles: true,
        },
      });

      return user?.roles?.includes("ADMIN") || false;
    } catch (error) {
      this.logger.error("Error checking admin status:", error);
      return false;
    }
  }

  async isUser(robloxUserId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { robloxUserId },
      select: { id: true },
    });
    return user !== null;
  }

  async banByRobloxUserId(robloxUserId: string, reason: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { robloxUserId },
      select: { id: true },
    });
    // Silent skip — non-registered impersonators have no User row to FK against
    if (!user) return;
    // No-op on existing ban — preserve any prior reason set by an admin
    await this.prisma.ban.upsert({
      where: { userId: user.id },
      update: {},
      create: { user: { connect: { id: user.id } }, reason },
    });
  }

  async isBanned(robloxUserId: string): Promise<boolean> {
    const ban = await this.prisma.ban.findFirst({
      where: {
        user: {
          robloxUserId,
        },
      },
    });
    return ban !== null;
  }

  /**
   * Return a Set of robloxUserIds (from the provided list) that are banned.
   * Single query - use this instead of calling isBanned in a loop.
   */
  async getBannedUserIds(robloxUserIds: string[]): Promise<Set<string>> {
    if (robloxUserIds.length === 0) return new Set();
    const bans = await this.prisma.ban.findMany({
      where: { user: { robloxUserId: { in: robloxUserIds } } },
      select: { user: { select: { robloxUserId: true } } },
    });
    return new Set(bans.map((b) => b.user.robloxUserId));
  }
}
