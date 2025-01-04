import { ExecutionContext, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class RobloxAuthGuard extends AuthGuard('roblox') {
  private readonly logger = new Logger(RobloxAuthGuard.name);

  async canActivate(context: ExecutionContext): Promise<boolean> {
    this.logger.debug('RobloxAuthGuard.canActivate called');
    const request = context.switchToHttp().getRequest();

    // Check if this is the callback route
    const isCallback = request.url.includes('/roblox/return');

    // For initial auth request, ensure session exists
    if (!isCallback && !request.session) {
      this.logger.error('No session available for auth request');
      throw new UnauthorizedException('Session not available');
    }

    try {
      const result = await super.canActivate(context);
      this.logger.debug('RobloxAuthGuard.canActivate result:', result);

      // For callback route, ensure we have state
      if (isCallback) {
        this.logger.debug('Callback route state check:', {
          queryState: request.query.state,
          sessionState: request.session?.oauth2state,
          session: request.session,
        });
      }

      return result as boolean;
    } catch (error) {
      this.logger.error('RobloxAuthGuard.canActivate error:', error);

      // If this is a state verification error, provide more context
      if (error.message?.includes('state')) {
        this.logger.error('State verification failed:', {
          queryState: request.query.state,
          sessionState: request.session?.oauth2state,
          session: request.session,
        });
      }

      throw error;
    }
  }

  handleRequest(err: any, user: any, info: any, context: any) {
    this.logger.debug('RobloxAuthGuard.handleRequest called', {
      hasError: !!err,
      hasUser: !!user,
      info,
      session: context?.req?.session,
      state: context?.req?.query?.state,
      sessionState: context?.req?.session?.oauth2state,
    });

    if (err || !user) {
      this.logger.error('Authentication failed:', { error: err, info });
      if (info?.message === 'Unable to verify authorization request state.') {
        this.logger.error('State verification details:', {
          state: context?.req?.query?.state,
          sessionState: context?.req?.session?.oauth2state,
          session: context?.req?.session,
        });
        throw new UnauthorizedException('Invalid OAuth state - session may have expired');
      }
    }

    return super.handleRequest(err, user, info, context);
  }
}
