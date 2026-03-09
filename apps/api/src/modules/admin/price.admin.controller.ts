import { Role } from "@bloxswaps/database";
import { Controller } from "@nestjs/common";
import { Roles } from "../auth/role.decorator";

@Controller("admin/prices")
@Roles(Role.ADMIN)
export class PriceAdminController {}
