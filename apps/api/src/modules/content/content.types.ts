import type { Page, Post } from "@bloxswaps/database";
import type { Job } from "bullmq";

export interface TranslatePostJobData {
  postId: Post["id"];
}

export interface TranslatePageJobData {
  pageId: Page["id"];
}

export type TranslatePostJob = Job<TranslatePostJobData, void, "translate">;
export type TranslatePageJob = Job<
  TranslatePageJobData,
  void,
  "translate-page"
>;

export type ContentJob = TranslatePostJob | TranslatePageJob;
