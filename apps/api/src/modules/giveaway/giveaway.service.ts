import { CreateGiveawayRequestResponseDto } from "@bloxswaps/dto";
import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class GiveawayService {
  constructor(private readonly prisma: PrismaService) {}

  createGiveaway({ items, tasks, ...data }: CreateGiveawayRequestResponseDto) {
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
}
