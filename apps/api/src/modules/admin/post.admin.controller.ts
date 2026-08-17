import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
import {
  type Post,
  type PostRevision,
  type PostTranslation,
  Role,
} from "@bloxswaps/database";
import {
  CreatePostRequestDto,
  LocaleTranslationStatusResponseDto,
  OffsetPaginatedPostsResponseDto,
  PostListQueryDto,
  PostResponseDto,
  PostRevisionResponseDto,
  PostTranslationResponseDto,
  TranslatePostRequestDto,
  TranslatePostResultResponseDto,
  UpdatePostRequestDto,
  UpdatePostStatusRequestDto,
  UpsertPostTranslationRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Delete,
  Get,
  Post as HttpPost,
  Param,
  Patch,
  Put,
  Query,
  SerializeOptions,
  Session,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { PostService } from "../content/post.service";
import { TranslationService } from "../content/translation.service";

@Controller("admin/posts")
@Roles(Role.ADMIN, Role.EDITOR)
export class PostAdminController {
  constructor(
    private readonly postService: PostService,
    private readonly translationService: TranslationService,
  ) {}

  @Get()
  @SerializeOptions({ type: OffsetPaginatedPostsResponseDto })
  listPosts(
    @Query(new ValidationPipe({ transform: true })) query: PostListQueryDto,
  ) {
    return this.postService.listPosts(query);
  }

  @HttpPost()
  @SerializeOptions({ type: PostResponseDto })
  createPost(
    @Body(new ValidationPipe({ transform: true })) args: CreatePostRequestDto,
  ) {
    return this.postService.createPost(args);
  }

  @Get(":postId")
  @SerializeOptions({ type: PostResponseDto })
  getPost(@Param("postId") postId: Post["id"]) {
    return this.postService.getPost(postId);
  }

  @Patch(":postId")
  @SerializeOptions({ type: PostResponseDto })
  updatePost(
    @Param("postId") postId: Post["id"],
    @Body(new ValidationPipe({ transform: true })) args: UpdatePostRequestDto,
  ) {
    return this.postService.updatePost(postId, args);
  }

  @Delete(":postId")
  async deletePost(@Param("postId") postId: Post["id"]) {
    await this.postService.deletePost(postId);
  }

  /** Backs both Publish and Update — the latter is the same action on an already-live post. */
  @HttpPost(":postId/publish")
  @SerializeOptions({ type: PostResponseDto })
  publishPost(@Param("postId") postId: Post["id"]) {
    return this.postService.publish(postId);
  }

  @Patch(":postId/status")
  @SerializeOptions({ type: PostResponseDto })
  updateStatus(
    @Param("postId") postId: Post["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpdatePostStatusRequestDto,
  ) {
    return this.postService.updateStatus(postId, args);
  }

  @Get(":postId/translations")
  @SerializeOptions({ type: LocaleTranslationStatusResponseDto })
  getTranslationStatuses(@Param("postId") postId: Post["id"]) {
    return this.postService.getTranslationStatuses(postId);
  }

  @Put(":postId/translations")
  @SerializeOptions({ type: PostTranslationResponseDto })
  upsertTranslation(
    @Param("postId") postId: Post["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpsertPostTranslationRequestDto,
    @Session() session: AuthenticatedSession,
  ) {
    return this.postService.upsertTranslation(postId, args, session.user.id);
  }

  @HttpPost(":postId/translations/translate")
  @SerializeOptions({ type: TranslatePostResultResponseDto })
  translatePost(
    @Param("postId") postId: Post["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: TranslatePostRequestDto,
  ) {
    return this.translationService.translatePost(postId, args);
  }

  @HttpPost(":postId/translations/:locale/approve")
  @SerializeOptions({ type: PostTranslationResponseDto })
  approveTranslation(
    @Param("postId") postId: Post["id"],
    @Param("locale") locale: PostTranslation["locale"],
    @Session() session: AuthenticatedSession,
  ) {
    return this.postService.approveTranslation(postId, locale, session.user.id);
  }

  @Delete(":postId/translations/:locale")
  async deleteTranslation(
    @Param("postId") postId: Post["id"],
    @Param("locale") locale: PostTranslation["locale"],
  ) {
    await this.postService.deleteTranslation(postId, locale);
  }

  @Get(":postId/revisions")
  @SerializeOptions({ type: PostRevisionResponseDto })
  listRevisions(@Param("postId") postId: Post["id"]) {
    return this.postService.listRevisions(postId);
  }

  @HttpPost(":postId/revisions/:revisionId/restore")
  @SerializeOptions({ type: PostTranslationResponseDto })
  restoreRevision(
    @Param("postId") postId: Post["id"],
    @Param("revisionId") revisionId: PostRevision["id"],
    @Session() session: AuthenticatedSession,
  ) {
    return this.postService.restoreRevision(
      postId,
      revisionId,
      session.user.id,
    );
  }
}
