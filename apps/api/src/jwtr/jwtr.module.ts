import { Module } from '@nestjs/common';
import * as Redis from 'redis';
import JWTR from 'jwt-redis';
import { ConfigService } from '@nestjs/config';
import { LocalJwtService } from '@api/src/jwtr/jwt.service';

const config = new ConfigService();

@Module({
  providers: [
    {
      provide: 'JWTR',
      useFactory: async () => {
        const redisClient = Redis.createClient({
          url: config.get('REDIS_URL_0'),
        });
        await redisClient.connect();
        const jwtr = new JWTR(redisClient as Redis.RedisClientType);
        return jwtr;
      },
    },
    LocalJwtService,
  ],
  exports: ['JWTR', LocalJwtService],
})
export class JWTRModule {}
