import { TokenPayloadDTO } from '@api/src/dtos/auth/token_payload.dto';
import { LocalJwtService } from '@api/src/jwtr/jwt.service';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { MiddlewareOptions, TRPCMiddleware } from 'nestjs-trpc';
import { IAppContext } from '../context/context.interface';

@Injectable()
export class ProtectedMiddleware implements TRPCMiddleware {
  private readonly logger = new Logger(ProtectedMiddleware.name);

  constructor(private readonly jwtService: LocalJwtService) {}

  async use(opts: MiddlewareOptions<IAppContext>) {
    const { ctx, next } = opts;
    const { req } = ctx;

    if (!req?.headers) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'No request headers found',
      });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'No authorization header',
      });
    }

    const [type, token] = authHeader.split(' ');
    if (type !== 'Bearer' || !token) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'Invalid authorization header format',
      });
    }

    try {
      const tokenPayload = new TokenPayloadDTO();
      tokenPayload.token = token;

      const result = await this.jwtService.verify(tokenPayload);
      if (!result.data) {
        throw new TRPCError({
          code: 'UNAUTHORIZED',
          message: 'Token verification failed',
        });
      }

      // Store the verified user data for use in subsequent middleware or handlers
      ctx.user = result.data;
      return next();
    } catch (error) {
      if (error instanceof TRPCError) {
        throw error;
      }
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: error instanceof UnauthorizedException ? error.message : 'Invalid token',
      });
    }
  }
}
