import { INVENTORY_LEADERBOARD_LIMIT } from "@api/src/constants/leaderboard.constants";
import type { User } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";
import Decimal from "decimal.js";

interface LeaderboardRow {
  roblox_username: User["robloxUsername"];
  roblox_display_name: User["robloxDisplayName"];
  roblox_user_id: User["robloxUserId"];
  total_inventory_value: Decimal;
}

@Injectable()
export class LeaderboardService {
  constructor(private prisma: PrismaService) {}

  async getInventoryLeaderboard() {
    const rows = await this.prisma.$queryRaw<LeaderboardRow[]>`
      SELECT
        u.roblox_username,
        u.roblox_display_name,
        u.roblox_user_id,
        SUM(ui.quantity * p.sell_price) AS total_inventory_value
      FROM "user" u
      JOIN "user_inventory" ui ON ui.user_id = u.id
      JOIN LATERAL (
        SELECT sell_price
        FROM "price"
        WHERE item_details_id = ui.item_details_id
        ORDER BY created_at DESC
        LIMIT 1
      ) p ON true
      WHERE u.public_profile = true
      GROUP BY u.id
      HAVING SUM(ui.quantity * p.sell_price) > 0
      ORDER BY total_inventory_value DESC, u.id ASC
      LIMIT ${INVENTORY_LEADERBOARD_LIMIT}
    `;

    return rows.map((row, index) => ({
      rank: index + 1,
      robloxUsername: row.roblox_username,
      robloxDisplayName: row.roblox_display_name,
      robloxUserId: row.roblox_user_id,
      totalInventoryValue: row.total_inventory_value,
    }));
  }
}
