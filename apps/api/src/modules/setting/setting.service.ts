import { DataCache } from "@api/src/common/utils/data-cache";
import {
  SETTINGS_CACHE_TTL,
  settingsSchema,
} from "@api/src/modules/setting/settings.constants";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, OnModuleInit } from "@nestjs/common";
import { Settings } from "./settings.types";

@Injectable()
export class SettingService implements OnModuleInit {
  private settingsCache = new DataCache<Settings>(
    async () => this.fetchSettings(),
    SETTINGS_CACHE_TTL,
    false,
  );

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    await this.settingsCache.refresh();
  }

  private async fetchSettings() {
    const overridenSettings = await this.prisma.setting.findMany();
    // Try to parse settings from the database using normal JSON parsing. Then, update the cache based on this
    // normal JSON parsing, or simply just use the string if the value cannot be parsed.
    const objectifiedOverridenSettings = overridenSettings.reduce<
      Record<string, unknown>
    >((accumulator, { key, value }) => {
      try {
        accumulator[key] = JSON.parse(value);
      } catch {
        accumulator[key] = value;
      }
      return accumulator;
    }, {});
    // Only store config values that are known keys - ignore others, we won't have any use for them in code
    // Additionally, if settings in the DB have been incorrectly manually edited, they will not be parsed correctly, so won't be
    // included in the cache, or their default value will be used instead for safety.
    return settingsSchema.parse(objectifiedOverridenSettings);
  }

  async getSettings(): Promise<Settings> {
    return await this.settingsCache.get();
  }

  async getSetting<K extends keyof Settings>(key: K): Promise<Settings[K]> {
    return (await this.getSettings())[key];
  }

  async updateSettings(rawSettings: Partial<Settings>) {
    const validatedSettings = settingsSchema.partial().parse(rawSettings);
    // Omitted DTO fields arrive as undefined keys through partial() — drop them or prisma upsert rejects on missing value.
    const keys = (
      Object.keys(validatedSettings) as Array<keyof Settings>
    ).filter((k) => validatedSettings[k] !== undefined);

    // Update the settings that are being changed - in transaction so all apply or none apply
    await this.prisma.$transaction(
      keys.map((key) =>
        this.prisma.setting.upsert({
          where: { key },
          update: { key, value: JSON.stringify(validatedSettings[key]) },
          create: { key, value: JSON.stringify(validatedSettings[key]) },
        }),
      ),
    );

    // Update the local cache by force refresh
    await this.settingsCache.refresh();
  }
}
