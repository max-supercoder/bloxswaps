import { createClient } from "redis";
import type { z } from "zod";
import { CHANNELS, type ChannelName } from "./channels";

type RedisClient = ReturnType<typeof createClient>;
type MessageType<C extends ChannelName> = z.infer<(typeof CHANNELS)[C]>;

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
    if (!this.publisher) {
      this.publisher = createClient({ url: this.url });
      await this.publisher.connect();
    }
    return this.publisher;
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
    const client = await this.getPublisher();
    await client.publish(channel, JSON.stringify(validated));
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
