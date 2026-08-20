import type { Server } from "node:http";
import { SESSION_COOKIE_NAME } from "@bloxswaps/common";
import { RedisService } from "@bloxswaps/nest";
import { ClassSerializerInterceptor } from "@nestjs/common";
import { NestFactory, Reflector } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { RedisStore } from "connect-redis";
import session from "express-session";
import "reflect-metadata";
import { AppModule } from "./app.module";
import {
  SERVER_HEADERS_TIMEOUT_MS,
  SERVER_KEEP_ALIVE_TIMEOUT_MS,
} from "./constants/server.constants";
import { SESSION_TTL } from "./modules/auth/auth.constants";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.set("trust proxy", 1); // For in prod when running http behind reverse proxy

  // Enable CORS for the frontend
  app.enableCors({
    origin:
      process.env.NODE_ENV === "production" ? "https://bloxswaps.com" : true,
    credentials: true, // Important for cookies/authentication
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "cache-control",
      "pragma",
    ],
  });

  // Avoids applying this annotation to every endpoint
  app.useGlobalInterceptors(
    new ClassSerializerInterceptor(app.get(Reflector), {
      excludeExtraneousValues: true,
    }),
  );

  app.use(
    session({
      secret: process.env.SESSION_SECRET as string,
      resave: false,
      saveUninitialized: false,
      name: SESSION_COOKIE_NAME,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        maxAge: SESSION_TTL,
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        httpOnly: true,
        path: "/",
        domain:
          process.env.NODE_ENV === "production" ? ".bloxswaps.com" : undefined,
      },
      store: new RedisStore({
        client: app.get(RedisService).getClient(),
        prefix: "session:",
      }),
    }),
  );

  // Keep-alive must outlive the ALB idle timeout so the ALB closes connections, not Node — prevents 502s
  const server: Server = app.getHttpServer();
  server.keepAliveTimeout = SERVER_KEEP_ALIVE_TIMEOUT_MS;
  server.headersTimeout = SERVER_HEADERS_TIMEOUT_MS;

  await app.listen(process.env.PORT || 3000);
}
bootstrap();
