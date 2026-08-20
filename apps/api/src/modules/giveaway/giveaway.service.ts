import type { Giveaway, GiveawayTask, User } from "@bloxswaps/database";
import type {
  CreateGiveawayRequestDto,
  OffsetPaginationQueryDto,
  UpdateGiveawayRequestDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import { InjectQueue } from "@nestjs/bullmq";
import { BadRequestException, Injectable } from "@nestjs/common";
import { Queue } from "bullmq";
import {
  GIVEAWAY_DRAW_JOB_BACKOFF_MS,
  GIVEAWAY_FEED_LIMIT,
  RECENT_WINNERS_LIMIT,
} from "./giveaway.constants";
import type { GiveawayDrawJobData } from "./giveaway.types";

@Injectable()
export class GiveawayService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue("giveaway") private readonly giveawayQueue: Queue,
  ) {}

  async createGiveaway({ items, tasks, ...data }: CreateGiveawayRequestDto) {
    const giveaway = await this.prisma.giveaway.create({
      data: {
        ...data,
        tasks: { create: tasks },
        items: { create: items },
      },
      include: {
        tasks: true,
        items: true,
      },
    });

    await this.queueGiveawayDrawJob(giveaway);

    return giveaway;
  }

  async updateGiveaway(
    giveawayId: Giveaway["id"],
    { items, tasks, taskUpdates, ...data }: UpdateGiveawayRequestDto,
  ) {
    const giveaway = await this.prisma.giveaway.update({
      where: {
        id: giveawayId,
        endsAt: { gt: new Date() }, // Prevent updating already closed giveaways
      },
      data: {
        ...data,
        tasks:
          tasks || taskUpdates
            ? {
                create: tasks, // Can't delete old tasks because people may already have completed these old tasks and gets messy
                update: taskUpdates?.map(({ id, description }) => ({
                  where: { id },
                  data: { description },
                })),
              }
            : undefined,
        items: items ? { deleteMany: {}, create: items } : undefined,
      },
      include: {
        tasks: true,
        items: true,
      },
    });

    await this.queueGiveawayDrawJob(giveaway);

    return giveaway;
  }

  async completeGiveawayTask(
    giveawayTaskId: GiveawayTask["id"],
    userId: User["id"],
  ) {
    // Check that the giveaway is still active
    const giveawayTask = await this.prisma.giveawayTask.findFirst({
      where: {
        id: giveawayTaskId,
      },
      include: {
        giveaway: true,
        giveawayTaskCompletions: {
          where: {
            userId,
          },
        },
      },
    });

    // Can't complete a non-existent task
    if (!giveawayTask)
      throw new BadRequestException("Giveaway task does not exist");

    const now = new Date();

    // Can't gain new entries when the giveaway has ended
    if (now > giveawayTask.giveaway.endsAt)
      throw new BadRequestException("Giveaway has ended");

    // Can't gain entries to giveaways that haven't started
    if (now < giveawayTask.giveaway.startsAt)
      throw new BadRequestException("Giveaway hasn't started");

    // Can't complete a task that has already been completed
    if (giveawayTask.giveawayTaskCompletions.length)
      throw new BadRequestException("Task already completed");

    // Otherwise, complete this task
    return await this.prisma.giveawayTaskCompletion.create({
      data: { giveawayTaskId, userId },
    });
  }

  async getAllGiveaways({ page, pageSize }: OffsetPaginationQueryDto) {
    const [total, items] = await this.prisma.$transaction([
      this.prisma.giveaway.count(),
      this.prisma.giveaway.findMany({
        include: {
          items: {
            include: {
              itemDetails: {
                include: {
                  prices: { orderBy: { createdAt: "desc" }, take: 1 },
                },
              },
            },
          },
          winners: { include: { user: true } },
          tasks: true,
        },
        orderBy: { endsAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getActiveGiveaways(
    languageCode: Giveaway["languageCode"] | undefined = undefined,
  ) {
    const now = new Date();
    // English giveaways show everywhere; localised ones only on their own language page
    const languageCodes =
      languageCode && languageCode !== "en" ? ["en", languageCode] : ["en"];
    const giveaways = await this.prisma.giveaway.findMany({
      // Include upcoming giveaways too; the client shows them but blocks entry until they start
      where: {
        endsAt: { gt: now },
        languageCode: { in: languageCodes },
      },
      include: {
        items: {
          include: {
            itemDetails: {
              include: { prices: { orderBy: { createdAt: "desc" }, take: 1 } },
            },
          },
        },
        winners: { include: { user: true } },
        tasks: true,
      },
      // Soonest-ending first
      orderBy: { endsAt: "asc" },
      take: GIVEAWAY_FEED_LIMIT,
    });

    // Total entry pool per giveaway = sum of each completed task's entry weight.
    const completionCounts = await this.prisma.giveawayTaskCompletion.groupBy({
      by: ["giveawayTaskId"],
      where: {
        giveawayTask: { giveawayId: { in: giveaways.map((g) => g.id) } },
      },
      _count: { giveawayTaskId: true },
    });
    const completionsByTask = new Map<GiveawayTask["id"], number>(
      completionCounts.map((row) => [
        row.giveawayTaskId,
        row._count.giveawayTaskId,
      ]),
    );

    return giveaways.map((giveaway) => ({
      ...giveaway,
      totalEntries: giveaway.tasks.reduce(
        (sum, task) =>
          sum + task.entries * (completionsByTask.get(task.id) ?? 0),
        0,
      ),
    }));
  }

  async getGiveawayTaskCompletions(
    giveawayId: Giveaway["id"],
    userId: User["id"],
  ) {
    return this.prisma.giveawayTaskCompletion.findMany({
      where: {
        userId,
        giveawayTask: {
          giveawayId,
        },
      },
      select: {
        giveawayTaskId: true,
      },
    });
  }

  async getRecentWinners() {
    return this.prisma.giveaway.findMany({
      where: {
        endsAt: { lt: new Date() },
        winners: { some: {} },
      },
      include: {
        items: {
          include: {
            itemDetails: {
              include: { prices: { orderBy: { createdAt: "desc" }, take: 1 } },
            },
          },
        },
        winners: { include: { user: true } },
        tasks: true,
      },
      orderBy: { endsAt: "desc" },
      take: RECENT_WINNERS_LIMIT,
    });
  }

  async queueGiveawayDrawJob(giveaway: Giveaway) {
    const delay = giveaway.endsAt.getTime() - Date.now();
    const jobId = `draw-${giveaway.id}`;
    const existingJob = await this.giveawayQueue.getJob(jobId);

    if (existingJob) {
      await existingJob.changeDelay(delay);
    } else {
      await this.giveawayQueue.add(
        "draw",
        { giveawayId: giveaway.id } as GiveawayDrawJobData,
        {
          jobId,
          delay,
          backoff: GIVEAWAY_DRAW_JOB_BACKOFF_MS,
          attempts: Number.MAX_SAFE_INTEGER,
          removeOnComplete: true,
        },
      );
    }
  }
}
