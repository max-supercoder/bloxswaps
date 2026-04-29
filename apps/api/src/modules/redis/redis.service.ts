import fs from "node:fs";
import path from "node:path";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CommandParser, createClient, defineScript } from "redis";
import { redisAllocationResultSchema } from "../trade/trade.schemas";
import {
  RedisAllocationInput,
  RedisAllocationResult,
  SuccessfulRedisAllocationResult,
} from "../trade/trade.types";

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  readonly client: ReturnType<typeof this.makeRedisClient>;

  constructor(private readonly configService: ConfigService) {
    this.client = this.makeRedisClient();
  }

  private makeRedisClient() {
    const allocateScriptPath = path.join(
      __dirname,
      "../trade/scripts",
      "allocate_trade.lua",
    );
    const deallocateScriptPath = path.join(
      __dirname,
      "../trade/scripts",
      "deallocate_trade.lua",
    );

    const allocateTradeLua = fs.readFileSync(allocateScriptPath, "utf8");
    const deallocateTradeLua = fs.readFileSync(deallocateScriptPath, "utf8");

    return createClient({
      url: this.configService.getOrThrow<string>("REDIS_URL"),
      scripts: {
        allocateTrade: defineScript({
          NUMBER_OF_KEYS: 0,
          SCRIPT: allocateTradeLua,
          parseCommand(parser: CommandParser, payload: RedisAllocationInput) {
            parser.push(JSON.stringify(payload));
          },
          transformReply(reply: string): RedisAllocationResult {
            const rawJson = JSON.parse(reply);
            return redisAllocationResultSchema.parse(rawJson);
          },
        }),
        deallocateTrade: defineScript({
          NUMBER_OF_KEYS: 0,
          SCRIPT: deallocateTradeLua,
          parseCommand(
            parser: CommandParser,
            payload: SuccessfulRedisAllocationResult["allocation"],
          ) {
            parser.push(JSON.stringify(payload));
          },
          transformReply(reply: string | number): boolean {
            return !!reply;
          },
        }),
      },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.client.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit();
  }
}
