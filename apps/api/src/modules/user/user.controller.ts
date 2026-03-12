import { User } from "@bloxswaps/database";
import { UserProfileResponseDto } from "@bloxswaps/dto";
import { Controller, Get, Param, SerializeOptions } from "@nestjs/common";
import { Public } from "../auth/public.decorator";
import { UserService } from "./user.service";

@Public()
@Controller("users")
export class UserController {
  constructor(private userService: UserService) {}

  @Get(":username")
  @SerializeOptions({ type: UserProfileResponseDto })
  async getPublicProfile(@Param("username") username: User["robloxUsername"]) {
    return await this.userService.getPublicProfile(username);
  }
}
