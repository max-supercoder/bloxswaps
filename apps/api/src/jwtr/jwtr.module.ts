import { LocalJwtService } from '@api/src/jwtr/jwt.service';
import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import JWTR from 'jwt-redis';
import * as Redis from 'redis';

const config = new ConfigService();

@Module({
  providers: [
    {
      provide: 'JWTR',
      useFactory: async () => {
        const logger = new Logger('JWTRModule');
        const redisUrl = config.get('REDIS_URL_0');
        const jwtSecret = config.get('JWT_ACCESS_TOKEN_SECRET');

        if (!jwtSecret) {
          logger.error('JWT_ACCESS_TOKEN_SECRET is not set');
          throw new Error('JWT_ACCESS_TOKEN_SECRET is required');
        }

        const redisClient = Redis.createClient({
          url: redisUrl,
        });

        redisClient.on('error', (err) => {
          logger.error('Redis client error:', err);
        });

        try {
          await redisClient.connect();
          const jwtr = new JWTR(redisClient as Redis.RedisClientType);
          return jwtr;
        } catch (error) {
          logger.error('Failed to connect to Redis:', error);
          throw error;
        }
      },
    },
    LocalJwtService,
  ],
  exports: ['JWTR', LocalJwtService],
})
export class JWTRModule {}
