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
  TranslatePageRequestDto,
  TranslatePostResultResponseDto,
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
import { TranslationService } from "../content/translation.service";

@Controller("admin/pages")
@Roles(Role.ADMIN, Role.EDITOR)
export class PageAdminController {
  constructor(
    private readonly pageService: PageService,
    private readonly translationService: TranslationService,
  ) {}

  @Get()
  @SerializeOptions({ type: PageResponseDto })
  listPages() {
    return this.pageService.listPages();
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
  updateStatus(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpdatePageStatusRequestDto,
  ) {
    return this.pageService.updateStatus(pageId, args.status);
  }

  @Post()
  @SerializeOptions({ type: PageResponseDto })
  createPage(
    @Body(new ValidationPipe({ transform: true })) args: CreatePageRequestDto,
  ) {
    return this.pageService.createPage(args);
  }

  @Put(":pageId/translations")
  @SerializeOptions({ type: PageTranslationResponseDto })
  upsertTranslation(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpsertPageTranslationRequestDto,
  ) {
    return this.pageService.upsertTranslation(pageId, args);
  }

  /** Publishing runs this on the queue; this is the same fan-out on demand. */
  @Post(":pageId/translations/translate")
  @SerializeOptions({ type: TranslatePostResultResponseDto })
  translatePage(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: TranslatePageRequestDto,
  ) {
    return this.translationService.translatePage(pageId, args);
  }

  @Post(":pageId/faqs")
  @SerializeOptions({ type: FaqResponseDto })
  createFaq(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpsertFaqRequestDto,
  ) {
    return this.pageService.createFaq(pageId, args);
  }

  @Put(":pageId/faqs/order")
  @SerializeOptions({ type: FaqResponseDto })
  reorderFaqs(
    @Param("pageId") pageId: Page["id"],
    @Body(new ValidationPipe({ transform: true })) args: ReorderFaqsRequestDto,
  ) {
    return this.pageService.reorderFaqs(pageId, args);
  }

  @Put("faqs/:faqId/translations")
  @SerializeOptions({ type: FaqTranslationResponseDto })
  upsertFaqTranslation(
    @Param("faqId") faqId: Faq["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpsertFaqRequestDto,
  ) {
    return this.pageService.upsertFaqTranslation(faqId, args);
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
