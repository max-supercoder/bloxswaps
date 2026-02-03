import { Settings } from '@api/src/common/types/settings.types';
import { SETTINGS_CACHE_TTL, settingsSchema } from '@api/src/constants/settings.constants';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { differenceInMilliseconds } from 'date-fns';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SettingService implements OnModuleInit {
  private lastCacheRefresh = new Date();
  private settingsCache: Settings;

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    await this.refreshSettings();
  }

  async refreshSettings() {
    const overridenSettings = await this.prisma.setting.findMany();
    // Try to parse settings from the database using normal JSON parsing. Then, update the cache based on this
    // normal JSON parsing, or simply just use the string if the value cannot be parsed.
    const objectifiedOverridenSettings = overridenSettings.reduce((accumulator, { key, value }) => {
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
    this.settingsCache = settingsSchema.parse(objectifiedOverridenSettings);
  }

  async get<K extends keyof Settings>(key: K): Promise<Settings[K]> {
    // Refresh the cache if necessary
    const now = new Date();
    if (differenceInMilliseconds(now, this.lastCacheRefresh) > SETTINGS_CACHE_TTL) {
      await this.refreshSettings();
      this.lastCacheRefresh = now;
    }
    // Return the value
    return this.settingsCache[key];
  }

  async update(rawSettings: Partial<Settings>) {
    const validatedSettings = settingsSchema.partial().parse(rawSettings);
    const keys = Object.keys(validatedSettings) as Array<keyof Settings>;

    // Update the settings that are being changed - in transaction so all apply or none apply
    await this.prisma.$transaction(
      keys.map((key) =>
        this.prisma.setting.upsert({
          where: { key },
          update: { key, value: JSON.stringify(validatedSettings[key]) },
          create: { key, value: JSON.stringify(validatedSettings[key]) },
        })
      )
    );

    // Update the local cache
    Object.assign(this.settingsCache, validatedSettings);
  }

  async set<K extends keyof Settings>(key: K, value: Settings[K]) {
    await this.update({ [key]: value });
  }
}
