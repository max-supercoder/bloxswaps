import {
  type DynamicModule,
  type FactoryProvider,
  Global,
  Module,
  type ModuleMetadata,
} from "@nestjs/common";
import { REDIS_URL } from "./redis.constants";
import { RedisService } from "./redis.service";

export interface RedisModuleOptions {
  url: string;
}

export interface RedisModuleAsyncOptions
  extends Pick<ModuleMetadata, "imports"> {
  useFactory: (
    // biome-ignore lint/suspicious/noExplicitAny: Nest DI factory args are typed by the inject array at runtime
    ...args: any[]
  ) => Promise<RedisModuleOptions> | RedisModuleOptions;
  inject?: FactoryProvider["inject"];
}

@Global()
@Module({})
export class RedisModule {
  static forRoot(options: RedisModuleOptions): DynamicModule {
    return {
      module: RedisModule,
      providers: [{ provide: REDIS_URL, useValue: options.url }, RedisService],
      exports: [RedisService],
    };
  }

  static forRootAsync(options: RedisModuleAsyncOptions): DynamicModule {
    return {
      module: RedisModule,
      imports: options.imports,
      providers: [
        {
          provide: REDIS_URL,
          // biome-ignore lint/suspicious/noExplicitAny: Nest DI factory args are typed by the inject array at runtime
          useFactory: async (...args: any[]) => {
            const { url } = await options.useFactory(...args);
            return url;
          },
          inject: options.inject,
        },
        RedisService,
      ],
      exports: [RedisService],
    };
  }
}
