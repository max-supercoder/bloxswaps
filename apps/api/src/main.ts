import { ClassSerializerInterceptor } from "@nestjs/common";
import { NestFactory, Reflector } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { PrismaSessionStore } from "@quixo3/prisma-session-store";
import * as session from "express-session";
import "reflect-metadata";
import { AppModule } from "./app.module";
import {
  SESSION_CHECK_PERIOD,
  SESSION_COOKIE_NAME,
  SESSION_TTL,
} from "./constants/auth.constants";
import { PrismaService } from "./modules/prisma/prisma.service";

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
      store: new PrismaSessionStore(app.get(PrismaService), {
        dbRecordIdIsSessionId: true,
        checkPeriod: SESSION_CHECK_PERIOD,
      }),
    }),
  );

  await app.listen(process.env.PORT || 3000);
}
bootstrap();
