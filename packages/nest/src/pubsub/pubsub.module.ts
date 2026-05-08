import {
  type DynamicModule,
  type FactoryProvider,
  Module,
  type ModuleMetadata,
} from "@nestjs/common";
import { PUBSUB_REDIS_URL } from "./pubsub.constants";
import { PubSubService } from "./pubsub.service";

export interface PubSubModuleOptions {
  url: string;
}

export interface PubSubModuleAsyncOptions
  extends Pick<ModuleMetadata, "imports"> {
  useFactory: (
    ...args: unknown[]
  ) => Promise<PubSubModuleOptions> | PubSubModuleOptions;
  inject?: FactoryProvider["inject"];
}

@Module({})
export class PubSubModule {
  static forRoot(options: PubSubModuleOptions): DynamicModule {
    return {
      module: PubSubModule,
      providers: [
        { provide: PUBSUB_REDIS_URL, useValue: options.url },
        PubSubService,
      ],
      exports: [PubSubService],
    };
  }

  static forRootAsync(options: PubSubModuleAsyncOptions): DynamicModule {
    return {
      module: PubSubModule,
      imports: options.imports,
      providers: [
        {
          provide: PUBSUB_REDIS_URL,
          useFactory: async (...args: unknown[]) => {
            const { url } = await options.useFactory(...args);
            return url;
          },
          inject: options.inject,
        },
        PubSubService,
      ],
      exports: [PubSubService],
    };
  }
}
