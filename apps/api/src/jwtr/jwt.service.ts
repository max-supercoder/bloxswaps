import { InvalidatePayloadDTO } from '@api/src/dtos/auth/invalidate_payload.dto';
import { SignJwtDTO } from '@api/src/dtos/auth/sign_jwt.dto';
import { TokenPayloadDTO } from '@api/src/dtos/auth/token_payload.dto';
import {
  handleSendError,
  handleSendFallbackError,
  handleSendWrittenData,
} from '@api/src/helper/responder';
import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class LocalJwtService {
  private readonly logger = new Logger(LocalJwtService.name);
  private secret: string;

  constructor(@Inject('JWTR') private readonly jwtr: any) {
    this.secret = process.env.JWT_ACCESS_TOKEN_SECRET!;
    if (!this.secret) {
      this.logger.error('JWT_ACCESS_TOKEN_SECRET is not set');
      throw new Error('JWT_ACCESS_TOKEN_SECRET is required');
    }
  }

  async sign(payload: SignJwtDTO, expiresIn: string, secret?: string) {
    try {
      const res = await this.jwtr.sign(payload, secret ?? this.secret, {
        expiresIn: expiresIn,
      });
      return handleSendWrittenData('Token signed', res);
    } catch (e) {
      this.logger.error('Failed to sign token:', e);
      return await handleSendFallbackError(e, 'Failed to sign token');
    }
  }

  async verify(payload: TokenPayloadDTO, secret?: string) {
    try {
      if (!payload.token) {
        this.logger.error('No token provided in payload');
        throw new UnauthorizedException('No token provided');
      }

      const decoded = this.jwtr.decode(payload.token);
      if (!decoded) {
        this.logger.error('Token is malformed');
        throw new UnauthorizedException('Token is malformed');
      }

      const r = await this.jwtr.verify(payload.token, secret ?? this.secret);
      return await handleSendWrittenData('Token verified', r);
    } catch (e: any) {
      this.logger.error('Token verification failed:', e);
      if (e.name === 'TokenExpiredError') {
        return await handleSendError({ message: 'Token expired' }, 'Token expired', 401);
      } else if (e.name === 'JsonWebTokenError') {
        throw new UnauthorizedException('Invalid token signature');
      } else {
        throw new UnauthorizedException(e.message || 'Token verification failed');
      }
    }
  }

  decode(payload: string) {
    try {
      const decoded = this.jwtr.decode(payload);
      return decoded;
    } catch (e) {
      this.logger.error('Failed to decode token:', e);
      return null;
    }
  }

  async invalidate(payload: InvalidatePayloadDTO) {
    try {
      const res = await this.jwtr.destroy(payload.jti);
      return handleSendWrittenData('Token invalidated', res);
    } catch (e) {
      this.logger.error('Failed to invalidate token:', e);
      return await handleSendFallbackError(e, 'Failed to destroy token');
    }
  }
}
