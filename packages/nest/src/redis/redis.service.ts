import { RedisClient } from "@bloxswaps/redis";
import {
  Inject,
  Injectable,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { REDIS_URL } from "./redis.constants";

@Injectable()
export class RedisService
  extends RedisClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(@Inject(REDIS_URL) url: string) {
    super(url);
  }

  async onModuleInit(): Promise<void> {
    await this.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.disconnect();
  }
}
