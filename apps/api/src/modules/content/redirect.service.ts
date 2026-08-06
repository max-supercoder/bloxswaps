import type { Redirect } from "@bloxswaps/database";
import type { CreateRedirectRequestDto } from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";

@Injectable()
export class RedirectService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Points fromPath at toPath, and re-points any existing redirect that already
   * targeted fromPath so chains collapse to a single hop.
   */
  async createRedirect({
    fromPath,
    toPath,
    statusCode,
  }: CreateRedirectRequestDto) {
    if (fromPath === toPath) return null;

    const [redirect] = await this.prisma.$transaction([
      this.prisma.redirect.upsert({
        where: { fromPath },
        create: { fromPath, toPath, statusCode },
        update: { toPath, statusCode },
      }),
      this.prisma.redirect.updateMany({
        where: { toPath: fromPath },
        data: { toPath },
      }),
    ]);

    return redirect;
  }

  findRedirect(fromPath: Redirect["fromPath"]) {
    return this.prisma.redirect.findUnique({ where: { fromPath } });
  }

  listRedirects() {
    return this.prisma.redirect.findMany({ orderBy: { createdAt: "desc" } });
  }

  deleteRedirect(redirectId: Redirect["id"]) {
    return this.prisma.redirect.delete({ where: { id: redirectId } });
  }
}
