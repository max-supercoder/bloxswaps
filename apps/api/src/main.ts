import { NestFactory, Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import * as session from 'express-session';
import { SESSION_CHECK_PERIOD, SESSION_COOKIE_NAME, SESSION_TTL } from './constants/auth.constants';
import { PrismaSessionStore } from '@quixo3/prisma-session-store';
import { PrismaService } from './modules/prisma/prisma.service';
import { ClassSerializerInterceptor } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Avoids applying this annotation to every endpoint
  app.useGlobalInterceptors(
    new ClassSerializerInterceptor(app.get(Reflector), {
      excludeExtraneousValues: true,
    })
  );

  app.use(
    session({
      secret: process.env.SESSION_SECRET as string,
      resave: false,
      saveUninitialized: false,
      name: SESSION_COOKIE_NAME,
      cookie: {
        secure: process.env.NODE_ENV == 'production',
        maxAge: SESSION_TTL,
      },
      store: new PrismaSessionStore(app.get(PrismaService), {
        dbRecordIdIsSessionId: true,
        checkPeriod: SESSION_CHECK_PERIOD,
      }),
    })
  );

  await app.listen(process.env.PORT || 3000);
}
bootstrap();
