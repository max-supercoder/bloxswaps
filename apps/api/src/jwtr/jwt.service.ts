import { InvalidatePayloadDTO } from '@api/src/dtos/auth/invalidate_payload.dto';
import { SignJwtDTO } from '@api/src/dtos/auth/sign_jwt.dto';
import { TokenPayloadDTO } from '@api/src/dtos/auth/token_payload.dto';
import { handleSendError, handleSendFallbackError, handleSendWrittenData } from '@api/src/helper/responder';
import { Inject, Injectable } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';


@Injectable()
export class LocalJwtService {
  private secret: string;

  constructor(
    @Inject('JWTR') private readonly jwtr: any,
  ) {
    this.secret = process.env.JWT_ACCESS_TOKEN_SECRET!;
  }

  async sign(payload: SignJwtDTO, expiresIn: string, secret?: string) {
    try {
      const res = await this.jwtr.sign(payload, secret ?? this.secret, {
        expiresIn: expiresIn,
      });
      // console.log('decode after signing', this.decode(res));
      // return res;
      return handleSendWrittenData('Token signed', res);
    } catch (e) {
      console.log(e);
      return await handleSendFallbackError(e, 'Failed to sign token');
    }
  }

  async verify(payload: TokenPayloadDTO, secret?: string) {
    try {
      const r = await this.jwtr.verify(payload, secret ?? this.secret);
      return await handleSendWrittenData('Token verified', r);
    } catch (e: any) {
      if (e.expiredAt) {
        // destroy expired token
        return await handleSendError(
          { message: 'Expired' },
          'Expired',
          401
        );
      } else {
        throw new UnauthorizedException();
      }
    }
  }

  decode(payload: string) {
    return this.jwtr.decode(payload);
  }

  async invalidate(payload: InvalidatePayloadDTO) {
    try {
      const res = await this.jwtr.destroy(payload.jti);
      return handleSendWrittenData('Token invalidated', res);
    } catch (e) {
      console.log(e);
      return await handleSendFallbackError(e, 'Failed to destroy token');
    }
  }
}
