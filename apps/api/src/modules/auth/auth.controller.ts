import { SESSION_COOKIE_NAME } from "@bloxswaps/common";
import {
  FriendChallengeResponseDto,
  LoginRequestDto,
  RobloxUsernameRequestDto,
  SessionResponseDto,
} from "@bloxswaps/dto";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Res,
  SerializeOptions,
  Session,
  ValidationPipe,
} from "@nestjs/common";
import type { Response } from "express";
import { AuthService } from "./auth.service";
import { PartialSession } from "./auth.types";
import { Public } from "./public.decorator";

@Controller("auth")
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post("passphrase")
  @Public()
  createPassphrase(@Body(new ValidationPipe()) args: RobloxUsernameRequestDto) {
    return this.authService.createPassphrase(args.robloxUsername);
  }

  @Post("friend-challenge")
  @Public()
  @SerializeOptions({ type: FriendChallengeResponseDto })
  createFriendChallenge(
    @Body(new ValidationPipe()) args: RobloxUsernameRequestDto,
  ) {
    return this.authService.createFriendChallenge(args.robloxUsername);
  }

  @Post("login")
  @Public()
  @SerializeOptions({ type: SessionResponseDto })
  async login(
    @Body(new ValidationPipe()) args: LoginRequestDto,
    @Session() session: PartialSession,
  ) {
    // If the user already has a valid session, just return that don't create another.
    if (session.user) return session;

    // Otherwise, create a new session and return it.
    const user = await this.authService.verifyLogin(
      args.robloxUsername,
      args.loginMethod,
    );
    session.user = user;
    session.expires = session.cookie.expires || undefined;
    return session;
  }

  @Post("logout")
  async logout(
    @Res({ passthrough: true }) response: Response,
    @Session() session: PartialSession,
  ) {
    await new Promise<void>((resolve, reject) => {
      session.destroy((err) => {
        if (err) reject(new BadRequestException("Logout failed"));
        else {
          response.clearCookie(SESSION_COOKIE_NAME);
          resolve();
        }
      });
    });
  }

  @Get("session")
  @SerializeOptions({ type: SessionResponseDto })
  getSession(@Session() session: PartialSession) {
    return session;
  }
}
