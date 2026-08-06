import type { PostRevision } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { PostRevisionUserResponseDto } from "./post-revision-user-response.dto";

export class PostRevisionResponseDto implements Partial<PostRevision> {
  @Expose()
  id: PostRevision["id"];

  @Expose()
  locale: PostRevision["locale"];

  @Expose()
  snapshot: PostRevision["snapshot"];

  @Expose()
  createdAt: PostRevision["createdAt"];

  @Expose()
  @Type(() => PostRevisionUserResponseDto)
  createdBy: PostRevisionUserResponseDto | null;
}
