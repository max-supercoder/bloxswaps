import { RobloxAuthGuard } from '@api/src/auth/guard/roblox.guard';
import { UserService } from '@api/src/user/user.service';
import { Controller, Get, UseGuards, Request, Response } from '@nestjs/common';
@Controller('auth')
export class AuthController {

  constructor(
    private readonly userService: UserService
  ) { }

  @UseGuards(RobloxAuthGuard)
  @Get('/login')
  async authRoblox() {
    // needs empty callback function
  }

  @UseGuards(RobloxAuthGuard)
  @Get('/roblox/return')
  async getRobloxToken(@Request() req: any, @Response() res: any) {
    // create an access token and ask the user to enter an email address to finish roblox login/sign up, or login if email setup is done
    const user = await this.userService.handleRobloxOAuth({
      robloxUserId: req.user.userId,
      robloxUsername: req.user.username,
      avatar: req.user.picture
    });

    if (user.code !== 200) {
      return user;
    }

    res.redirect(
      `${process.env.LOGIN_REDIRECT}?at=${user.data.accessToken}&type=roblox&needSetup=${user.data.needSetup
      }&username=${req.user.username}`
    );
  }


}
