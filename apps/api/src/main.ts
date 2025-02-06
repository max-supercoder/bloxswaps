import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import * as session from 'express-session';
import { SESSION_LENGTH } from './constants/auth.constants';
import { PrismaSessionStore } from '@quixo3/prisma-session-store';
import { PrismaService } from './modules/prisma/prisma.service';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.use(
    session({
      secret: process.env.SESSION_SECRET as string,
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: true,
        maxAge: SESSION_LENGTH,
      },
      store: new PrismaSessionStore(app.get(PrismaService), { dbRecordIdIsSessionId: true }),
    })
  );
  await app.listen(process.env.PORT || 3000);
}
bootstrap();
