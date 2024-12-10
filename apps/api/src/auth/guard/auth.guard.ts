import { LocalJwtService } from '@api/src/jwtr/jwt.service';
import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private localJwtService: LocalJwtService,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // const data = context.switchToRpc().getData();
    const data = context.switchToHttp().getRequest();
    let token = null;
    if (!data.headers) {
      token = data.token;
    } else {
      token = this.extractTokenFromHeader(data.headers);
    }

    if (!token) {
      throw new UnauthorizedException();
    }
    try {
      let payload;
      try {
        try {
          payload = await this.localJwtService.verify(token);
        } catch (e) {
          // check if route includes /user, try verifying with VERIFY_EMAIL_TOKEN, the user might be requesting user data from the email verification page
          if (data.route.path === '/user') {
            payload = await this.localJwtService.verify(
              token,
              'JWT_REFRESH_TOKEN_SECRET'
            );
          } else {
            throw new UnauthorizedException();
          }
        }
      } catch (e) {
        throw new UnauthorizedException();
      }
      if (payload.code != 201) {
        throw new HttpException(payload.message, payload.code);
      }

      data['user'] = payload.data;
    } catch (e: any) {
      if (e instanceof UnauthorizedException) {
        throw new HttpException(
          'Unauthorized',
          HttpStatus.UNAUTHORIZED,
          e
        );
      } else if (e instanceof HttpException) {
        throw e;
      } else {
        throw new HttpException(
          'Something went wrong. Please contact support',
          HttpStatus.BAD_REQUEST,
          e
        );
      }
    }
    return true;
  }

  private extractTokenFromHeader(request: any): string | undefined {
    if (request.authorization) {
      const [type, token] = request.authorization?.split(' ') ?? [];
      return type === 'Bearer' ? token : undefined;
    }
    return request;
  }
}
