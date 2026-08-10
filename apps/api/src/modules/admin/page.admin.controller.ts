import { resolveCmsPage } from "@bloxswaps/common";
import { type Faq, type Page, Role } from "@bloxswaps/database";
import {
  CreatePageRequestDto,
  FaqResponseDto,
  FaqTranslationResponseDto,
  PageLookupResponseDto,
  PageResponseDto,
  PageTranslationResponseDto,
  ReorderFaqsRequestDto,
  UpdatePageStatusRequestDto,
  UpsertFaqRequestDto,
  UpsertPageTranslationRequestDto,
} from "@bloxswaps/dto";
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { PageService } from "../content/page.service";

@Controller("admin/pages")
@Roles(Role.ADMIN, Role.EDITOR)
export class PageAdminController {
  constructor(private readonly pageService: PageService) {}

  @Get()
  async listPages() {
    return await this.pageService.listPages();
  }

  /**
   * Resolves whatever an editor pasted — full URL, locale-prefixed path, bare path — to the CMS
   * entry it refers to. A managed page with no entry yet resolves with `page: null` so the admin
   * can show what is missing; only an unmanaged URL is an error.
   */
  @Get("lookup")
  @SerializeOptions({ type: PageLookupResponseDto })
  async lookupPage(@Query("url") url: string) {
    const resolved = resolveCmsPage(url ?? "");
    if (!resolved)
      throw new BadRequestException(
        `${url} is not a page the CMS manages — check the URL, or ask a developer to add the route`,
      );

    return {
      ...resolved,
      page: await this.pageService.findPageByPath(resolved.path),
    };
  }

  @Patch(":pageId/status")
  @SerializeOptions({ type: PageResponseDto })
  async updateStatus(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpdatePageStatusRequestDto,
  ) {
    return await this.pageService.updateStatus(pageId, args.status);
  }

  @Post()
  @SerializeOptions({ type: PageResponseDto })
  async createPage(
    @Body(new ValidationPipe({ transform: true })) args: CreatePageRequestDto,
  ) {
    return await this.pageService.createPage(args);
  }

  @Put(":pageId/translations")
  @SerializeOptions({ type: PageTranslationResponseDto })
  async upsertTranslation(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpsertPageTranslationRequestDto,
  ) {
    return await this.pageService.upsertTranslation(pageId, args);
  }

  @Post(":pageId/faqs")
  @SerializeOptions({ type: FaqResponseDto })
  async createFaq(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpsertFaqRequestDto,
  ) {
    return await this.pageService.createFaq(pageId, args);
  }

  @Put(":pageId/faqs/order")
  @SerializeOptions({ type: FaqResponseDto })
  async reorderFaqs(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true })) args: ReorderFaqsRequestDto,
  ) {
    return await this.pageService.reorderFaqs(pageId, args);
  }

  @Put("faqs/:faqId/translations")
  @SerializeOptions({ type: FaqTranslationResponseDto })
  async upsertFaqTranslation(
    @Param("faqId") faqId: Faq["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpsertFaqRequestDto,
  ) {
    return await this.pageService.upsertFaqTranslation(faqId, args);
  }

  @Delete("faqs/:faqId")
  async deleteFaq(@Param("faqId") faqId: Faq["id"]) {
    await this.pageService.deleteFaq(faqId);
  }

  @Delete(":pageId")
  async deletePage(@Param("pageId") pageId: Page["id"]) {
    await this.pageService.deletePage(pageId);
  }
}
