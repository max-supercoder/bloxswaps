import { TRPCContext } from '@api/src/trpc/trpc-context';
import { TrpcRouter } from '@api/src/trpc/trpc.router';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import cors, { CorsOptions } from 'cors';
import express from 'express';
import session from 'express-session';
import passport from 'passport';
import swaggerUi from 'swagger-ui-express';
import { createOpenApiExpressMiddleware, generateOpenApiDocument } from 'trpc-openapi';
import { AppModule } from './app.module';

import 'dotenv/config';


async function bootstrap() {
    const app = await NestFactory.create(AppModule, { rawBody: true });

    // CORS
    const dnsWhiteList = ['http://localhost:3000', 'http://localhost:3002'];
    const corsOptions: CorsOptions = {
        credentials: true,
        origin: (origin, callback) => {
            if (origin === undefined || dnsWhiteList.includes(origin)) return callback(null, true);
            return callback(new Error(`Not allowed by CORS ${origin}`));
        }
    };
    app.use(cors(corsOptions));

    // Global middleware
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
    app.use(cookieParser());

    // tRPC Rest API
    const trpc = app.get(TrpcRouter);
    trpc.applyMiddleware(app);
    app.use(
        '/rest',
        createOpenApiExpressMiddleware({
            router: trpc.appRouter,
            createContext: TRPCContext.createTRPCContext
        })
    );

    // Passport authentication
    app.use(passport.initialize());
    app.use(
        session({
            secret: process.env.SESSION_SECRET!,
            resave: false,
            saveUninitialized: false,
            cookie: {
                secure: process.env.NODE_ENV === 'production',
                maxAge: 24 * 60 * 60 * 1000
            }
        })
    );

    // Swagger
    const swagger = express();
    const openApiDocument = generateOpenApiDocument(trpc.appRouter, {
        title: 'Swagger docs',
        description: 'OpenAPI compliant REST API built using tRPC with Express',
        version: '1.0.0',
        baseUrl: 'http://localhost:3001/rest',
        tags: ['auth', 'user']
    });
    swagger.use('/api-docs', swaggerUi.serve);
    swagger.get('/api-docs', swaggerUi.setup(openApiDocument));

    // Start servers
    const server = await app.listen(process.env.PORT!);
    server.setTimeout(1800000);
    console.log(`Server running on port http://localhost:${process.env.PORT}`);
    swagger.listen(process.env.SWAGGER_PORT, () => {
        console.log(`API docs started on http://localhost:${process.env.SWAGGER_PORT}/api-docs`);
    });
}
bootstrap()
