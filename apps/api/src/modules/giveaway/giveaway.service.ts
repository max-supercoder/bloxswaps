import {
  CreateGiveawayRequestDto,
  UpdateGiveawayRequestDto,
} from "@bloxswaps/dto";
import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class GiveawayService {
  constructor(private readonly prisma: PrismaService) {}

  createGiveaway({ items, tasks, ...data }: CreateGiveawayRequestDto) {
    return this.prisma.giveaway.create({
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

  updateGiveaway(
    giveawayId: number,
    { items, tasks, ...data }: UpdateGiveawayRequestDto,
  ) {
    return this.prisma.giveaway.update({
      where: { id: giveawayId },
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
}
