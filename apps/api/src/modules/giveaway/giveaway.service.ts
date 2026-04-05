import { GiveawayTask, User } from "@bloxswaps/database";
import {
  CreateGiveawayRequestDto,
  UpdateGiveawayRequestDto,
} from "@bloxswaps/dto";
import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class GiveawayService {
  constructor(private readonly prisma: PrismaService) {}

  async createGiveaway({ items, tasks, ...data }: CreateGiveawayRequestDto) {
    return await this.prisma.giveaway.create({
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
  }

  async updateGiveaway(
    giveawayId: number,
    { items, tasks, ...data }: UpdateGiveawayRequestDto,
  ) {
    return await this.prisma.giveaway.update({
      where: {
        id: giveawayId,
        endsAt: { gt: new Date() }, // Prevent updating already closed giveaways
      },
      data: {
        ...data,
        tasks: tasks ? { create: tasks } : undefined, // Only create new tasks if update called with a new task, can't delete old tasks because people may already have completed these old tasks and gets messy
        items: items ? { deleteMany: {}, create: items } : undefined,
      },
      include: {
        tasks: true,
        items: true,
      },
    });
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

  async getActiveGiveaways(userId: User["id"] | undefined = undefined) {
    const now = new Date();

    const giveaways = await this.prisma.giveaway.findMany({
      where: {
        endsAt: {
          gt: now,
        },
        startsAt: {
          lte: now,
        },
      },
      include: {
        items: true,
        tasks: {
          // Filter task completions by user id if we are given one, otherwise don't include in response
          include: userId
            ? {
                giveawayTaskCompletions: {
                  where: {
                    userId,
                  },
                },
              }
            : {},
        },
      },
    });

    return giveaways;
  }
}
