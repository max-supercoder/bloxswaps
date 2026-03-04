import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import noblox from "noblox.js";
import "reflect-metadata";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const logger = new Logger("Bootstrap");

  app.enableShutdownHooks();

  // Configure noblox.js proxy
  const proxyUrl = process.env.PROXY_URL;
  const proxyKey = process.env.PROXY_KEY;
  const proxyEnabled = process.env.PROXY_ENABLED === "true";
  if (proxyUrl && proxyKey) {
    noblox.configure({
      proxy: {
        url: proxyUrl,
        key: proxyKey,
        enabled: proxyEnabled,
      },
    });
    logger.log("Noblox.js proxy configured");
  }

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`Bot application listening on port ${port}`);
}
bootstrap();
