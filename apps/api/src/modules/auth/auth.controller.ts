import {
  FriendChallengeResponseDto,
  RobloxUsernameRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthService } from "./auth.service";
import { Public } from "./public.decorator";

@Controller("auth")
export class AuthController {
  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {}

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

  @Post()
  @Public()
  login() {}
}
