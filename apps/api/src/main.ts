import type { Server } from "node:http";
import { ClassSerializerInterceptor } from "@nestjs/common";
import { NestFactory, Reflector } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import "reflect-metadata";
import { AppModule } from "./app.module";
import {
  SERVER_HEADERS_TIMEOUT_MS,
  SERVER_KEEP_ALIVE_TIMEOUT_MS,
} from "./constants/server.constants";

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

  // Populates req.cookies, which is where the auth controller reads the refresh token from
  app.use(cookieParser());

  // Avoids applying this annotation to every endpoint
  app.useGlobalInterceptors(
    new ClassSerializerInterceptor(app.get(Reflector), {
      excludeExtraneousValues: true,
    }),
  );

  // Keep-alive must outlive the ALB idle timeout so the ALB closes connections, not Node — prevents 502s
  const server: Server = app.getHttpServer();
  server.keepAliveTimeout = SERVER_KEEP_ALIVE_TIMEOUT_MS;
  server.headersTimeout = SERVER_HEADERS_TIMEOUT_MS;

  await app.listen(process.env.PORT || 3000);
}
bootstrap();
