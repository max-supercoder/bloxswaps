import type { Post } from "@bloxswaps/database";
import type { Job } from "bullmq";

export interface TranslatePostJobData {
  postId: Post["id"];
}

export type TranslatePostJob = Job<TranslatePostJobData, void, "translate">;

export type ContentJob = TranslatePostJob;
