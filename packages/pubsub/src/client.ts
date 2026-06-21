import { createClient } from "redis";
import type { z } from "zod";
import { CHANNELS, type ChannelName } from "./channels";

type RedisClient = ReturnType<typeof createClient>;
type MessageType<C extends ChannelName> = z.infer<(typeof CHANNELS)[C]>;

// A publish is best-effort and must never block its caller — bound connect + send.
const PUBLISH_TIMEOUT_MS = 5000;
const CONNECT_TIMEOUT_MS = 4000;

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  message: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export class PubSubClient {
  // Connection url
  private readonly url: string;
  // Redis clients - need two
  private publisher?: RedisClient;
  private subscriber?: RedisClient;

  constructor(url: string) {
    this.url = url;
  }

  /**
   * Get the publisher redis client lazily - we can't have one instance that does both in pub/sub mode
   * Lazy in case this instance is only publishing or only subscribing
   */
  private async getPublisher(): Promise<RedisClient> {
    if (this.publisher) return this.publisher;
    const client = createClient({
      url: this.url,
      socket: {
        connectTimeout: CONNECT_TIMEOUT_MS,
        reconnectStrategy: (retries) => Math.min(retries * 200, 3000),
      },
    });
    // node-redis throws on an unhandled "error" — failures surface via the publish timeout.
    client.on("error", () => undefined);
    await client.connect();
    // Cache only after a successful connect so a failed attempt isn't reused.
    this.publisher = client;
    return client;
  }

  /**
   * Get the subscriber redis client lazily - we can't have one instance that does both in pub/sub mode
   * Lazy in case this instance is only publishing or only subscribing
   */
  private async getSubscriber(): Promise<RedisClient> {
    if (!this.subscriber) {
      this.subscriber = createClient({ url: this.url });
      await this.subscriber.connect();
    }
    return this.subscriber;
  }

  /**
   * Publish a message to a channel
   */
  async publish<C extends ChannelName>(
    channel: C,
    data: MessageType<C>,
  ): Promise<void> {
    const schema = CHANNELS[channel];
    const validated = schema.parse(data);
    await withTimeout(
      this.getPublisher().then((client) =>
        client.publish(channel, JSON.stringify(validated)),
      ),
      PUBLISH_TIMEOUT_MS,
      `pub/sub publish to "${channel}" timed out`,
    );
  }

  /**
   * Subscribe to messages from a channel
   * Returns an unsubscribe function that removes this specific listener
   * Can also unsubscribe all listeners from the channel using `unsubscribe`
   */
  async subscribe<C extends ChannelName>(
    channel: C,
    handler: (data: MessageType<C>) => void,
  ): Promise<() => Promise<void>> {
    const client = await this.getSubscriber();
    // Keep a reference here so that we can do per listener unsubscribe if we want to.
    // Need to do this as we wrap the handler in a listener function that does the message parsing, so we don't have an
    // external reference to the wrapper.
    const wrappedHandler = (message: string) => {
      const schema = CHANNELS[channel];
      const parsed = schema.parse(JSON.parse(message));
      handler(parsed as MessageType<C>);
    };
    await client.subscribe(channel, wrappedHandler);
    // Return a function to unsubscribe this particular listener
    return async () => {
      await client.unsubscribe(channel, wrappedHandler);
    };
  }

  /**
   * Unsubscribe all listeners from a channel
   */
  async unsubscribe(channel: ChannelName): Promise<void> {
    if (!this.subscriber) return;
    await this.subscriber.unsubscribe(channel);
  }

  /**
   * Disconnect from active clients
   */
  async disconnect(): Promise<void> {
    await Promise.all([this.publisher?.quit(), this.subscriber?.quit()]);
    this.publisher = undefined;
    this.subscriber = undefined;
  }
}
