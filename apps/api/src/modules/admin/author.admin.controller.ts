import { type Author, Role } from "@bloxswaps/database";
import {
  AuthorResponseDto,
  CreateAuthorRequestDto,
  UpdateAuthorRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { AuthorService } from "../content/author.service";

@Controller("admin/authors")
@Roles(Role.ADMIN, Role.EDITOR)
export class AuthorAdminController {
  constructor(private readonly authorService: AuthorService) {}

  @Get()
  @SerializeOptions({ type: AuthorResponseDto })
  async listAuthors() {
    return await this.authorService.listAuthors();
  }

  @Post()
  @SerializeOptions({ type: AuthorResponseDto })
  async createAuthor(
    @Body(new ValidationPipe({ transform: true })) args: CreateAuthorRequestDto,
  ) {
    return await this.authorService.createAuthor(args);
  }

  @Patch(":authorId")
  @SerializeOptions({ type: AuthorResponseDto })
  async updateAuthor(
    @Param("authorId") authorId: Author["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpdateAuthorRequestDto,
  ) {
    return await this.authorService.updateAuthor(authorId, args);
  }

  @Delete(":authorId")
  async deleteAuthor(@Param("authorId") authorId: Author["id"]) {
    await this.authorService.deleteAuthor(authorId);
  }
}
