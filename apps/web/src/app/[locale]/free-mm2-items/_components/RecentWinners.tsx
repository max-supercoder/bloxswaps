"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import LogoLoop, {
  type LogoItem,
} from "@web/src/components/ui/common/LogoLoop";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useRecentWinners } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { useRobloxAvatar } from "@web/src/hooks/util/useRobloxAvatar";
import { Link } from "@web/src/i18n/navigation";
import { abbreviatePrice } from "@web/src/lib/utils";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { giveawayValue, heroPrize, isEnded, prizeName } from "./giveaway-utils";

type Winner = NonNullable<GiveawayResponseDto["winners"]>[number];
type ItemDetails = GiveawayResponseDto["items"][number]["itemDetails"];

type RecentWinner = {
  winner: Winner;
  prize: string;
  value: string;
  image: NonNullable<ItemDetails>["image"] | undefined;
  rarity: NonNullable<ItemDetails>["rarity"] | undefined;
};

const MAX_RECENT_WINNERS = 12;

// Flatten winners from every ended giveaway into a single feed, newest first.
function buildRecentWinners(giveaways: GiveawayResponseDto[]): RecentWinner[] {
  return giveaways
    .filter((giveaway) => isEnded(giveaway) && giveaway.winners?.length)
    .flatMap((giveaway) => {
      const hero = heroPrize(giveaway);
      return (giveaway.winners ?? []).map((winner) => ({
        winner,
        prize: hero?.itemDetails?.displayName ?? prizeName(giveaway),
        value: giveawayValue(giveaway).toString(),
        image: hero?.itemDetails?.image,
        rarity: hero?.itemDetails?.rarity,
        wonAt: new Date(winner.createdAt).getTime(),
      }));
    })
    .sort((a, b) => b.wonAt - a.wonAt)
    .slice(0, MAX_RECENT_WINNERS)
    .map(({ winner, prize, value, image, rarity }) => ({
      winner,
      prize,
      value,
      image,
      rarity,
    }));
}

export function RecentWinners() {
  const t = useTranslations("GIVEAWAY.RECENT_WINNERS");
  const { data: giveaways = [], isLoading } = useRecentWinners();

  const recentWinners = buildRecentWinners(giveaways);

  if (isLoading || recentWinners.length === 0) return null;

  const logos: LogoItem[] = recentWinners.map((recentWinner) => ({
    node: <WinnerCard {...recentWinner} />,
  }));

  return (
    <section className="relative mt-14 overflow-hidden py-8">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2 select-none text-center text-[13vw] font-black leading-none tracking-tighter text-white/[0.03]"
      >
        WINNERS
      </span>
      <h2 className="mb-6 text-center text-xl font-bold tracking-tight text-white">
        {t("TITLE")}
      </h2>
      <div className="overflow-hidden" dir="ltr">
        <LogoLoop
          logos={logos}
          speed={40}
          gap={12}
          logoHeight={72}
          pauseOnHover
          fadeOut
          fadeOutColor="#06080d"
          ariaLabel={t("TITLE")}
        />
      </div>
    </section>
  );
}

function WinnerCard({ winner, prize, value, image, rarity }: RecentWinner) {
  const t = useTranslations("GIVEAWAY.RECENT_WINNERS");
  const avatarUrl = useRobloxAvatar(
    winner.user.robloxUserId,
    winner.user.avatarUrl,
  );
  const initial = winner.user.robloxDisplayName.charAt(0).toUpperCase();
  const rarityColor = getRarityColor(rarity ?? "");

  return (
    <Link
      href={{
        pathname: "/users/[username]",
        params: { username: winner.user.robloxUsername },
      }}
      className="flex w-[240px] items-center gap-3 rounded-2xl border border-border/60 bg-surface/40 p-3 transition-colors hover:border-accent/40 hover:bg-surface/70"
    >
      <div className="relative size-12 shrink-0">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full opacity-30 blur-lg"
          style={{ backgroundColor: rarityColor }}
        />
        <Image
          alt={prize}
          className="relative object-contain"
          fill
          sizes="48px"
          src={image || fallbackImage}
        />
        <span className="absolute -end-1 -bottom-1 grid size-5 place-items-center overflow-hidden rounded-full bg-overlay text-[8px] font-black text-muted ring-2 ring-surface">
          {avatarUrl ? (
            <Image
              alt={winner.user.robloxDisplayName}
              className="object-cover"
              fill
              sizes="20px"
              src={avatarUrl}
            />
          ) : (
            initial
          )}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-white">
          {winner.user.robloxDisplayName}
        </p>
        <p className="truncate text-xs text-muted">{t("WON", { prize })}</p>
      </div>

      <span className="flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums text-white">
        <CoinIcon className="size-3.5" />
        {abbreviatePrice(value)}
      </span>
    </Link>
  );
}
