import { Prisma, PrismaClient } from "@bloxswaps/database";
import { Injectable, Logger, OnModuleInit } from "@nestjs/common";

@Injectable()
export class PrismaService
  extends PrismaClient<{ log: [{ emit: "event"; level: "query" }] }>
  implements OnModuleInit
{
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({ log: [{ emit: "event", level: "query" }] });

    this.$on("query", (e: Prisma.QueryEvent) => {
      if (e.duration > 500) {
        this.logger.warn(
          `slow query ${e.duration}ms: ${e.query.slice(0, 200)} params=${e.params.slice(0, 200)}`,
        );
      }
    });
  }

  async onModuleInit() {
    await this.$connect();
  }
}
