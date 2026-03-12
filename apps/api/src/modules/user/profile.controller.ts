import { User } from "@bloxswaps/database";
import { PublicProfileResponseDto } from "@bloxswaps/dto";
import { Controller, Get, Param, SerializeOptions } from "@nestjs/common";
import { Public } from "../auth/public.decorator";
import { UserService } from "./user.service";

@Public()
@Controller("profile")
export class ProfileController {
  constructor(private userService: UserService) {}

  @Get(":username")
  @SerializeOptions({ type: PublicProfileResponseDto })
  async getPublicProfile(@Param("username") username: User["robloxUsername"]) {
    return await this.userService.getPublicProfile(username);
  }
}
