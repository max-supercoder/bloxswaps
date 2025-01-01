import { RobloxAuthGuard } from '@api/src/auth/guard/roblox.guard';
import { UserService } from '@api/src/user/user.service';
import { Controller, Get, Request, Response, UseGuards } from '@nestjs/common';
import { Response as ExpressResponse } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private readonly userService: UserService) {}

  @UseGuards(RobloxAuthGuard)
  @Get('/login')
  async authRoblox() {
    // needs empty callback function
  }

  @UseGuards(RobloxAuthGuard)
  @Get('/roblox/return')
  async getRobloxToken(@Request() req: any, @Response() res: ExpressResponse) {
    // create an access token and ask the user to enter an email address to finish roblox login/sign up, or login if email setup is done
    const user = await this.userService.handleRobloxOAuth({
      robloxUserId: req.user.userId,
      robloxUsername: req.user.username,
      avatar: req.user.picture,
    });

    if (user.code !== 200) {
      return user;
    }

    try {
      return res.redirect(
        `${process.env.LOGIN_REDIRECT}/en/login-redirect?type=roblox&needSetup=true&username=${req.user.username}&at=${user.data.accessToken}&avatar=${req.user.picture}&robloxId=${req.user.userId}`
      );
    } catch (error) {
      console.error('Auth error:', error);
      return res.redirect(
        `${process.env.LOGIN_REDIRECT}/en/login-redirect?error=Authentication failed`
      );
    }
  }
}
