"use client";

import type {
  GiveawayResponseDto,
  ItemDetailsQuantityResponseDto,
  UpdateGiveawayRequestDto,
} from "@bloxswaps/dto";
import { Button, Card, cn, Spinner } from "@heroui/react";
import {
  ArrowCounterClockwiseIcon,
  GiftIcon,
  ListChecksIcon,
  PlusIcon,
  TicketIcon,
  TrophyIcon,
} from "@phosphor-icons/react";
import { useAdminGiveawaysQuery } from "@web/src/hooks/admin/useAdminGiveawaysQuery";
import { useAdminItemsQuery } from "@web/src/hooks/admin/useAdminItemsQuery";
import { useUpdateGiveaway } from "@web/src/hooks/admin/useAdminMutations";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import {
  isValidTaskUrl,
  LANGUAGE_OPTIONS,
  TASK_TYPE_LABELS,
  toDatetimeLocal,
} from "./giveaway-form.shared";
import {
  EMPTY_TASK,
  ItemThumb,
  type PrizeDraft,
  PrizePicker,
  type TaskDraft,
  TaskRowsEditor,
} from "./giveaway-form-fields";

type Status = "scheduled" | "live" | "ended";

const STATUS_META: Record<Status, { label: string; className: string }> = {
  scheduled: {
    label: "Scheduled",
    className: "border-blue-400/30 bg-blue-500/10 text-blue-300",
  },
  live: {
    label: "Live",
    className: "border-emerald-400/30 bg-emerald-500/10 text-emerald-300",
  },
  ended: {
    label: "Ended",
    className: "border-white/15 bg-white/5 text-white/50",
  },
};

function getStatus(giveaway: GiveawayResponseDto): Status {
  const now = Date.now();
  const start = new Date(giveaway.startsAt).getTime();
  const end = new Date(giveaway.endsAt).getTime();
  if (now < start) return "scheduled";
  if (now > end) return "ended";
  return "live";
}

function formatRange(giveaway: GiveawayResponseDto): string {
  const opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  };
  const start = new Date(giveaway.startsAt).toLocaleString(undefined, opts);
  const end = new Date(giveaway.endsAt).toLocaleString(undefined, opts);
  return `${start} → ${end}`;
}

function EndedGiveawaySummary({
  giveaway,
  itemsMap,
}: {
  giveaway: GiveawayResponseDto;
  itemsMap: Map<string, ItemDetailsQuantityResponseDto>;
}) {
  const winners = giveaway.winners ?? [];
  const minsSinceEnd =
    (Date.now() - new Date(giveaway.endsAt).getTime()) / 60_000;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-md border border-white/10 bg-overlay px-4 py-3 text-sm text-gray-400">
        <ArrowCounterClockwiseIcon className="shrink-0" size={18} />
        This giveaway has ended and its winners are final — it can no longer be
        edited.
      </div>

      <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
        <div className="mb-4 flex items-center gap-2">
          <TrophyIcon className="text-amber-400" size={18} weight="duotone" />
          <h4 className="text-sm font-bold text-white">Winners</h4>
          <span className="text-[11px] text-gray-500">
            {winners.length}/{giveaway.winnerCount}
          </span>
        </div>
        {winners.length === 0 ? (
          <p className="text-sm text-gray-500">
            {minsSinceEnd > 2
              ? "No winners were drawn — there may have been too few entries."
              : "Winners are being drawn…"}
          </p>
        ) : (
          <div className="space-y-2">
            {winners.map((winner) => (
              <div
                key={winner.user.robloxUserId}
                className="flex items-center gap-3 rounded-md border border-border/30 bg-background/60 px-3 py-2.5"
              >
                <TrophyIcon
                  className="shrink-0 text-amber-400"
                  size={16}
                  weight="fill"
                />
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">
                    {winner.user.robloxDisplayName}
                  </span>
                  <span className="text-[11px] text-gray-500">
                    @{winner.user.robloxUsername}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
        <div className="mb-4 flex items-center gap-2">
          <GiftIcon className="text-accent" size={18} />
          <h4 className="text-sm font-bold text-white">Prizes</h4>
        </div>
        <div className="space-y-3">
          {giveaway.items.map((prize) => {
            const meta = itemsMap.get(prize.itemDetailsId);
            return (
              <div
                key={prize.itemDetailsId}
                className="flex items-center gap-3 rounded-md border border-border/40 bg-background p-3"
              >
                <ItemThumb meta={meta} size={40} />
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">
                    {meta?.displayName ?? prize.itemDetailsId}
                  </span>
                  {meta ? (
                    <span className="text-[11px] text-gray-500">
                      {meta.rarity} · {meta.type}
                    </span>
                  ) : null}
                </div>
                <span className="shrink-0 text-xs font-semibold text-white/70">
                  ×{prize.quantity}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
        <div className="mb-4 flex items-center gap-2">
          <ListChecksIcon className="text-accent" size={18} />
          <h4 className="text-sm font-bold text-white">Entry tasks</h4>
        </div>
        <div className="space-y-2">
          {giveaway.tasks.map((task) => (
            <div
              key={task.id}
              className="flex items-center gap-3 rounded-md border border-border/30 bg-background/60 px-3 py-2.5"
            >
              <TicketIcon className="shrink-0 text-gray-500" size={16} />
              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm text-white/80">
                  {task.description}
                </span>
                <span className="text-[11px] text-gray-500">
                  {TASK_TYPE_LABELS[task.type]} · {task.url}
                </span>
              </div>
              <span className="shrink-0 text-xs font-semibold text-accent">
                +{task.entries}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function GiveawayEditor({
  giveaway,
  items,
  itemsMap,
}: {
  giveaway: GiveawayResponseDto;
  items: ItemDetailsQuantityResponseDto[];
  itemsMap: Map<string, ItemDetailsQuantityResponseDto>;
}) {
  const updateGiveaway = useUpdateGiveaway();

  const [startsAt, setStartsAt] = useState(toDatetimeLocal(giveaway.startsAt));
  const [endsAt, setEndsAt] = useState(toDatetimeLocal(giveaway.endsAt));
  const [winnerCount, setWinnerCount] = useState(String(giveaway.winnerCount));
  const [languageCode, setLanguageCode] = useState(giveaway.languageCode);
  const [prizes, setPrizes] = useState<PrizeDraft[]>(
    giveaway.items.map((item) => ({
      itemDetailsId: item.itemDetailsId,
      quantity: item.quantity,
    })),
  );
  const [newTasks, setNewTasks] = useState<TaskDraft[]>([]);

  const addPrize = (itemDetailsId: string) => {
    setPrizes((prev) =>
      prev.some((p) => p.itemDetailsId === itemDetailsId)
        ? prev
        : [...prev, { itemDetailsId, quantity: 1 }],
    );
  };

  const setPrizeQuantity = (itemDetailsId: string, quantity: number) => {
    setPrizes((prev) =>
      prev.map((p) =>
        p.itemDetailsId === itemDetailsId ? { ...p, quantity } : p,
      ),
    );
  };

  const removePrize = (itemDetailsId: string) => {
    setPrizes((prev) => prev.filter((p) => p.itemDetailsId !== itemDetailsId));
  };

  const updateNewTask = (index: number, patch: Partial<TaskDraft>) => {
    setNewTasks((prev) =>
      prev.map((task, i) => (i === index ? { ...task, ...patch } : task)),
    );
  };

  const addNewTask = () => setNewTasks((prev) => [...prev, { ...EMPTY_TASK }]);

  const removeNewTask = (index: number) => {
    setNewTasks((prev) => prev.filter((_, i) => i !== index));
  };

  const startDate = startsAt ? new Date(startsAt) : null;
  const endDate = endsAt ? new Date(endsAt) : null;
  const validDates =
    startDate != null &&
    endDate != null &&
    endDate.getTime() > startDate.getTime();
  const validNewTasks = newTasks.every(
    (task) =>
      task.description.trim().length > 0 &&
      parseInt(task.entries, 10) > 0 &&
      isValidTaskUrl(task.url),
  );

  const isValid =
    validDates &&
    parseInt(winnerCount, 10) > 0 &&
    languageCode.length > 0 &&
    prizes.length > 0 &&
    prizes.every((p) => p.quantity > 0) &&
    validNewTasks;

  const handleSave = () => {
    if (!isValid || startDate == null || endDate == null) return;

    const payload: UpdateGiveawayRequestDto = {
      startsAt: startDate,
      endsAt: endDate,
      winnerCount: parseInt(winnerCount, 10),
      languageCode,
      items: prizes.map((p) => ({
        itemDetailsId: p.itemDetailsId,
        quantity: p.quantity,
      })),
    };

    if (newTasks.length > 0) {
      payload.tasks = newTasks.map((task) => ({
        type: task.type,
        description: task.description.trim(),
        entries: parseInt(task.entries, 10),
        url: task.url.trim(),
      }));
    }

    updateGiveaway.mutate(
      { giveawayId: giveaway.id, data: payload },
      { onSuccess: () => setNewTasks([]) },
    );
  };

  return (
    <div className="space-y-6">
      <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
        <h4 className="mb-4 text-sm font-bold text-white">Schedule</h4>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-white">Starts at</span>
            <input
              className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-white">Ends at</span>
            <input
              className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-white">Winners</span>
            <input
              className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
              min="1"
              step="1"
              type="number"
              value={winnerCount}
              onChange={(e) => setWinnerCount(e.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-white">Language</span>
            <select
              className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {startDate && endDate && !validDates ? (
          <p className="mt-3 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
            End time must be after the start time.
          </p>
        ) : null}
      </Card>

      <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
        <div className="mb-4 flex items-center gap-2">
          <GiftIcon className="text-accent" size={18} />
          <h4 className="text-sm font-bold text-white">Prizes</h4>
          <span className="text-xs text-gray-500">
            Saving replaces the entire prize set
          </span>
        </div>

        <PrizePicker
          emptyHint="Add at least one prize"
          items={items}
          itemsMap={itemsMap}
          prizes={prizes}
          onAdd={addPrize}
          onQuantityChange={setPrizeQuantity}
          onRemove={removePrize}
        />
      </Card>

      <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ListChecksIcon className="text-accent" size={18} />
            <h4 className="text-sm font-bold text-white">Entry tasks</h4>
          </div>
          <Button
            className="h-9 shrink-0 border border-accent/30 bg-overlay font-medium text-white"
            size="sm"
            onPress={addNewTask}
          >
            <PlusIcon size={16} />
            Add task
          </Button>
        </div>

        <div className="space-y-2">
          {giveaway.tasks.map((task) => (
            <div
              key={task.id}
              className="flex items-center gap-3 rounded-md border border-border/30 bg-background/60 px-3 py-2.5"
            >
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                Locked
              </span>
              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm text-white/80">
                  {task.description}
                </span>
                <span className="text-[11px] text-gray-500">
                  {TASK_TYPE_LABELS[task.type]} · {task.url}
                </span>
              </div>
              <span className="shrink-0 text-xs font-semibold text-accent">
                +{task.entries}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-3 text-[11px] text-gray-500">
          Existing tasks can't be removed — users may have already completed
          them. You can only add new tasks.
        </p>

        {newTasks.length > 0 ? (
          <div className="mt-4">
            <TaskRowsEditor
              rowClassName="border-accent/20"
              tasks={newTasks}
              onChange={updateNewTask}
              onRemove={removeNewTask}
            />
          </div>
        ) : null}
      </Card>

      <Button
        className="h-12 w-full border border-accent/30 bg-linear-to-r from-accent to-red-600 font-medium text-white shadow-lg transition-all hover:shadow-accent/30"
        isDisabled={!isValid}
        isPending={updateGiveaway.isPending}
        onPress={handleSave}
      >
        {({ isPending }) => (isPending ? "Saving..." : "Save changes")}
      </Button>
    </div>
  );
}

export default function ManageGiveaways() {
  const {
    data,
    isPending,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useAdminGiveawaysQuery();
  const { data: items } = useAdminItemsQuery();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const giveaways = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data],
  );

  const itemsMap = useMemo(
    () => new Map((items ?? []).map((item) => [item.id, item] as const)),
    [items],
  );

  const selected = giveaways.find((g) => g.id === selectedId) ?? null;

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-lg bg-linear-to-r from-accent/20 to-[#D31027]/20 p-2">
              <TrophyIcon className="text-accent" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">Giveaways</h3>
              <p className="text-sm text-gray-400">
                Select a giveaway to edit its schedule, prizes, and tasks
              </p>
            </div>
          </div>

          {isPending ? (
            <div className="flex items-center justify-center py-12">
              <Spinner color="current" size="sm" />
              <span className="ml-3 text-sm text-gray-400">Loading...</span>
            </div>
          ) : isError ? (
            <div className="py-12 text-center text-sm text-red-400">
              Failed to load giveaways
            </div>
          ) : giveaways.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-500">
              No giveaways yet — create one from the Create tab
            </div>
          ) : (
            <div className="space-y-2">
              {giveaways.map((giveaway) => {
                const status = getStatus(giveaway);
                const meta = STATUS_META[status];
                const isSelected = giveaway.id === selectedId;
                return (
                  <button
                    key={giveaway.id}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-md border border-border/40 bg-background px-4 py-3 text-left transition-colors hover:bg-surface/30",
                      isSelected && "border-accent/50 bg-surface/40",
                    )}
                    type="button"
                    onClick={() =>
                      setSelectedId(isSelected ? null : giveaway.id)
                    }
                  >
                    <span
                      className={cn(
                        "shrink-0 rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                        meta.className,
                      )}
                    >
                      {meta.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-white">
                        #{giveaway.id} · {formatRange(giveaway)}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {giveaway.winnerCount} winner
                        {giveaway.winnerCount === 1 ? "" : "s"} ·{" "}
                        {giveaway.items.length} prize
                        {giveaway.items.length === 1 ? "" : "s"} ·{" "}
                        {giveaway.tasks.length} task
                        {giveaway.tasks.length === 1 ? "" : "s"}
                      </span>
                    </div>
                  </button>
                );
              })}

              {hasNextPage ? (
                <Button
                  className="mt-1 w-full border border-border/50 bg-overlay font-medium text-white"
                  isPending={isFetchingNextPage}
                  size="sm"
                  onPress={() => fetchNextPage()}
                >
                  {isFetchingNextPage ? "Loading..." : "Load more"}
                </Button>
              ) : null}
            </div>
          )}
        </Card>
      </motion.div>

      {selected ? (
        getStatus(selected) === "ended" ? (
          <motion.div
            key={selected.id}
            variants={ADMIN_ANIMATION_VARIANTS.cardLift}
          >
            <EndedGiveawaySummary giveaway={selected} itemsMap={itemsMap} />
          </motion.div>
        ) : (
          <motion.div
            key={selected.id}
            variants={ADMIN_ANIMATION_VARIANTS.cardLift}
          >
            <GiveawayEditor
              key={selected.id}
              giveaway={selected}
              items={items ?? []}
              itemsMap={itemsMap}
            />
          </motion.div>
        )
      ) : null}
    </motion.div>
  );
}
