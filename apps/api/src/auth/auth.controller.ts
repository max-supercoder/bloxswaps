import { RobloxAuthGuard } from '@api/src/auth/guard/roblox.guard';
import { UserService } from '@api/src/user/user.service';
import { Controller, Get, Logger, Request, Response, UseGuards } from '@nestjs/common';
import { Response as ExpressResponse } from 'express';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly userService: UserService) {}

  @UseGuards(RobloxAuthGuard)
  @Get('/login')
  async authRoblox() {
    this.logger.debug('Starting Roblox auth flow');
    // needs empty callback function
  }

  @UseGuards(RobloxAuthGuard)
  @Get('/roblox/return')
  async getRobloxToken(@Request() req: any, @Response() res: ExpressResponse) {
    this.logger.debug('Roblox callback received', { user: req.user });

    try {
      // create an access token and ask the user to enter an email address to finish roblox login/sign up, or login if email setup is done
      const user = await this.userService.handleRobloxOAuth({
        robloxUserId: req.user.userId,
        robloxUsername: req.user.username,
        avatar: req.user.picture,
      });

      this.logger.debug('User service response:', user);

      if (user.code !== 200) {
        this.logger.error('User service error:', user);
        return user;
      }

      const redirectUrl = `${process.env.LOGIN_REDIRECT}/en/login-redirect?type=roblox&needSetup=true&username=${req.user.username}&at=${user.data.accessToken}&avatar=${req.user.picture}&robloxId=${req.user.userId}`;
      this.logger.debug('Redirecting to:', redirectUrl);

      return res.redirect(redirectUrl);
    } catch (error) {
      this.logger.error('Auth error:', error);
      return res.redirect(
        `${process.env.LOGIN_REDIRECT}/en/login-redirect?error=Authentication failed`
      );
    }
  }
}
