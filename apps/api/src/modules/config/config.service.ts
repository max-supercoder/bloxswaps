import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigKey, isConfigKey } from '@api/src/common/types/config.types';
import { CONFIG_DEFAULTS } from '@api/src/constants/config.constants';

@Injectable()
class ConfigService implements OnModuleInit {
  configCache: Map<ConfigKey, any> = new Map(Object.entries(CONFIG_DEFAULTS) as [ConfigKey, any][]);

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    await this.refreshConfig();
  }

  async refreshConfig() {
    // Only store config values that are known keys - ignore others, we won't have any use for them in code
    const liveConfigValues = await this.prisma.config.findMany();
    liveConfigValues.forEach(({ key, value }) => {
      if (isConfigKey(key)) this.configCache.set(key as ConfigKey, this.parseConfigValue(value));
    });
  }

  private parseConfigValue(value: string): any {
    // Boolean check
    if (value.toLowerCase() === 'true') return true;
    if (value.toLowerCase() === 'false') return false;

    // Number check
    const num = Number(value);
    if (!isNaN(num) && isFinite(num)) {
      return num;
    }

    // Check if it's a valid date.
    const potentialDate = new Date(value);
    if (!isNaN(potentialDate.getTime())) {
      // It's a valid date, return the Date object.
      return potentialDate;
    }

    // JSON check
    try {
      return JSON.parse(value);
    } catch (e) {
      // Not JSON, return the original string
      return value;
    }
  }
}
