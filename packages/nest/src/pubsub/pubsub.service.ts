import { PubSubClient } from "@bloxswaps/pubsub";
import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PUBSUB_REDIS_URL } from "./pubsub.constants";

@Injectable()
export class PubSubService extends PubSubClient implements OnModuleDestroy {
  constructor(@Inject(PUBSUB_REDIS_URL) url: string) {
    super(url);
  }

  async onModuleDestroy(): Promise<void> {
    await this.disconnect();
  }
}
