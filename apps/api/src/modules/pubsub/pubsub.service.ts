import { PubSubClient } from "@bloxswaps/pubsub";
import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class PubSubService extends PubSubClient implements OnModuleDestroy {
  constructor(configService: ConfigService) {
    super(configService.getOrThrow<string>("REDIS_URL"));
  }

  async onModuleDestroy(): Promise<void> {
    await this.disconnect();
  }
}
