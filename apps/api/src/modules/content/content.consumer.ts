import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { ContentJob, TranslatePostJob } from "./content.types";
import { TranslationService } from "./translation.service";

/**
 * Runs the translation fan-out off the request. Publishing calls DeepL for 20 locales, which is
 * far too slow to hold an editor's request open — so publish returns immediately and the post
 * appears in other languages as each one lands.
 */
@Processor("content")
export class ContentConsumer extends WorkerHost {
  private readonly logger = new Logger(ContentConsumer.name);

  constructor(private readonly translationService: TranslationService) {
    super();
  }

  async process(job: ContentJob): Promise<void> {
    switch (job.name) {
      case "translate":
        return this.processTranslateJob(job);
    }
  }

  private async processTranslateJob(job: TranslatePostJob): Promise<void> {
    const { postId } = job.data;

    // Approved locales are left alone: a human has edited or signed those off, and re-publishing
    // the English source must not silently overwrite their work.
    const { translated, skipped, failed } =
      await this.translationService.translatePost(postId, {});

    this.logger.log(
      `Post ${postId}: translated ${translated.length}, skipped ${skipped.length}, failed ${failed.length}`,
    );

    // Throwing hands the job back to BullMQ to retry — a DeepL blip should not leave a published
    // post permanently missing languages.
    if (failed.length)
      throw new Error(
        `Failed locales: ${failed.map((entry) => entry.locale).join(", ")}`,
      );
  }
}
