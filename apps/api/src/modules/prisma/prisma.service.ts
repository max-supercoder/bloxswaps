import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@bloxswaps/database';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor(private configService: ConfigService) {
    super({ datasources: { db: { url: configService.getOrThrow('DATABASE_URL') } } });
  }

  async onModuleInit() {
    await this.$connect();
  }
}
