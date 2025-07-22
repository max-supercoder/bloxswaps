import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Settings } from '@api/src/common/types/settings.types';
import { settingsSchema } from '@api/src/constants/settings.constants';

@Injectable()
class SettingsService implements OnModuleInit {
  private lastCacheRefresh = new Date();
  private settingsCache: Settings;

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    await this.refreshConfig();
  }

  async refreshConfig() {
    const overridenSettings = await this.prisma.setting.findMany();
    const objectifiedOverridenSettings = overridenSettings.reduce((accumulator, { key, value }) => {
      accumulator[key] = value;
      return accumulator;
    }, {});
    // Only store config values that are known keys - ignore others, we won't have any use for them in code
    this.settingsCache = settingsSchema.parse(objectifiedOverridenSettings);
  }

  async get(key: keyof Settings) {
    return this.settingsCache[key];
  }

  async set<K extends keyof Settings>(key: K, value: Settings[K]) {
    // Update stored settings
    await this.prisma.setting.upsert({
      where: {
        key,
      },
      update: {
        key,
        value: String(value),
      },
      create: {
        key,
        value: String(value),
      },
    });
    // Update cache immediately
    this.settingsCache[key] = value;
  }
}
