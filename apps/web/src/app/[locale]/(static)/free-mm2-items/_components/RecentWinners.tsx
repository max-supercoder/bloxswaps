import { cn } from "@heroui/react";
import { TrophyIcon } from "@phosphor-icons/react";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";

export interface RecentWinner {
  id: string;
  displayName: string;
  initial: string;
  amount: number;
}

interface Props {
  winners: RecentWinner[];
}

export function RecentWinners({ winners }: Props) {
  if (winners.length === 0) return null;

  return (
    <section className="mt-12 rounded-md border border-border bg-overlay p-4 sm:p-5">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-white">
          <TrophyIcon size={18} weight="duotone" className="text-amber-400" />
          Latest winners
        </h2>
        <span className="text-xs text-muted">Amount</span>
      </div>
      <ul className="divide-y divide-separator">
        {winners.map((winner, index) => (
          <li key={winner.id} className="flex items-center gap-3 py-3">
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold leading-none",
                index === 0
                  ? "bg-warning/15 text-warning"
                  : "bg-surface-secondary text-muted",
              )}
            >
              {index + 1}
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-sm font-semibold text-foreground">
              {winner.initial}
            </span>
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
              {winner.displayName}
            </p>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-secondary px-2.5 py-1 text-xs font-semibold text-white">
              <CoinIcon className="h-3.5 w-3.5" />
              {abbreviatePrice(String(winner.amount))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
