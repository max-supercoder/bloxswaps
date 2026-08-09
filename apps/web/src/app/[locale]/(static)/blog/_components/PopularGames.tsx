import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";

export interface PopularGame {
  slug: string;
  title: string;
  href: string;
  iconUrl?: string | null;
}

interface PopularGamesProps {
  games: PopularGame[];
  label: string;
}

export default function PopularGames({ games, label }: PopularGamesProps) {
  if (games.length === 0) return null;

  return (
    <div className="mt-5 flex flex-wrap items-center justify-center gap-x-1 gap-y-2">
      <span className="me-2 text-xs font-semibold uppercase tracking-wider text-white/35">
        {label}
      </span>
      {games.map((game) => (
        <Link
          key={game.slug}
          href={game.href as Route}
          className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white/70 transition-colors hover:bg-white/5 hover:text-white"
        >
          <GameIcon game={game} />
          {game.title}
        </Link>
      ))}
    </div>
  );
}

function GameIcon({ game }: { game: PopularGame }) {
  return (
    <span className="relative flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-[5px] bg-black/30">
      {game.iconUrl ? (
        <Image
          fill
          alt={game.title}
          className="object-cover"
          sizes="20px"
          src={game.iconUrl}
        />
      ) : (
        <span className="text-[10px] font-bold text-white/60">
          {game.title.charAt(0)}
        </span>
      )}
    </span>
  );
}
