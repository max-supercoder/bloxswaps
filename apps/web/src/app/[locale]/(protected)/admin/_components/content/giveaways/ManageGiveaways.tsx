"use client";

import type {
  GiveawayItemRequestDto,
  GiveawayResponseDto,
  GiveawayTaskResponseDto,
  ItemDetailsQuantityResponseDto,
  UpdateGiveawayRequestDto,
} from "@bloxswaps/dto";
import {
  Button,
  Card,
  cn,
  Input,
  NumberField,
  Spinner,
  TextField,
} from "@heroui/react";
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
import { isValidTaskUrl, TASK_TYPE_LABELS } from "./giveaway-form.shared";
import {
  DateTimeField,
  EMPTY_TASK,
  FIELD_INPUT_CLASS,
  Field,
  ItemThumb,
  LanguageField,
  NUMBER_FIELD_GROUP_CLASS,
  type PrizeDraft,
  PrizePicker,
  type TaskDraft,
  TaskRowsEditor,
} from "./giveaway-form-fields";

type Status = "scheduled" | "live" | "ended";

const STATUS_META: Record<Status, { label: string; className: string }> = {
  scheduled: {
    label: "Scheduled",
    className: "border-warning/30 bg-warning/10 text-warning",
  },
  live: {
    label: "Live",
    className: "border-success/30 bg-success/10 text-success",
  },
  ended: {
    label: "Ended",
    className: "border-border bg-surface-secondary text-muted",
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
  itemsMap: Map<
    ItemDetailsQuantityResponseDto["id"],
    ItemDetailsQuantityResponseDto
  >;
}) {
  const winners = giveaway.winners ?? [];
  const minsSinceEnd =
    (Date.now() - new Date(giveaway.endsAt).getTime()) / 60_000;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-md border border-border bg-overlay px-4 py-3 text-sm text-muted">
        <ArrowCounterClockwiseIcon className="shrink-0" size={18} />
        This giveaway has ended and its winners are final, it can no longer be
        edited.
      </div>

      <Card className="border border-border bg-overlay p-6">
        <div className="mb-4 flex items-center gap-2">
          <TrophyIcon className="text-foreground" size={18} weight="duotone" />
          <h4 className="text-sm font-bold text-white">Winners</h4>
          <span className="text-[11px] text-muted">
            {winners.length}/{giveaway.winnerCount}
          </span>
        </div>
        {winners.length === 0 ? (
          <p className="text-sm text-muted">
            {minsSinceEnd > 2
              ? "No winners were drawn, there may have been too few entries."
              : "Winners are being drawn…"}
          </p>
        ) : (
          <div className="space-y-2">
            {winners.map((winner) => (
              <div
                key={winner.user.robloxUserId}
                className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2.5"
              >
                <TrophyIcon
                  className="shrink-0 text-foreground"
                  size={16}
                  weight="fill"
                />
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">
                    {winner.user.robloxDisplayName}
                  </span>
                  <span className="text-[11px] text-muted">
                    @{winner.user.robloxUsername}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="border border-border bg-overlay p-6">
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
                className="flex items-center gap-3 rounded-md border border-border bg-background p-3"
              >
                <ItemThumb meta={meta} size={40} />
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">
                    {meta?.displayName ?? prize.itemDetailsId}
                  </span>
                  {meta ? (
                    <span className="text-[11px] text-muted">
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

      <Card className="border border-border bg-overlay p-6">
        <div className="mb-4 flex items-center gap-2">
          <ListChecksIcon className="text-accent" size={18} />
          <h4 className="text-sm font-bold text-white">Entry tasks</h4>
        </div>
        <div className="space-y-2">
          {giveaway.tasks.map((task) => (
            <div
              key={task.id}
              className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2.5"
            >
              <TicketIcon className="shrink-0 text-muted" size={16} />
              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm text-white/80">
                  {task.description}
                </span>
                <span className="text-[11px] text-muted">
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
  itemsMap: Map<
    ItemDetailsQuantityResponseDto["id"],
    ItemDetailsQuantityResponseDto
  >;
}) {
  const updateGiveaway = useUpdateGiveaway();

  const [startsAt, setStartsAt] = useState<Date | null>(
    new Date(giveaway.startsAt),
  );
  const [endsAt, setEndsAt] = useState<Date | null>(new Date(giveaway.endsAt));
  const [winnerCount, setWinnerCount] = useState<
    GiveawayResponseDto["winnerCount"]
  >(giveaway.winnerCount);
  const [languageCode, setLanguageCode] = useState(giveaway.languageCode);
  const [prizes, setPrizes] = useState<PrizeDraft[]>(
    giveaway.items.map((item) => ({
      itemDetailsId: item.itemDetailsId,
      quantity: item.quantity,
    })),
  );
  const [newTasks, setNewTasks] = useState<TaskDraft[]>([]);
  // Overlay of edited descriptions, tasks absent from it render their saved value
  const [taskDescriptions, setTaskDescriptions] = useState<
    Partial<
      Record<
        GiveawayTaskResponseDto["id"],
        GiveawayTaskResponseDto["description"]
      >
    >
  >({});

  const addPrize = (itemDetailsId: GiveawayItemRequestDto["itemDetailsId"]) => {
    setPrizes((prev) =>
      prev.some((p) => p.itemDetailsId === itemDetailsId)
        ? prev
        : [...prev, { itemDetailsId, quantity: 1 }],
    );
  };

  const setPrizeQuantity = (
    itemDetailsId: GiveawayItemRequestDto["itemDetailsId"],
    quantity: GiveawayItemRequestDto["quantity"],
  ) => {
    setPrizes((prev) =>
      prev.map((p) =>
        p.itemDetailsId === itemDetailsId ? { ...p, quantity } : p,
      ),
    );
  };

  const removePrize = (
    itemDetailsId: GiveawayItemRequestDto["itemDetailsId"],
  ) => {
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

  const setTaskDescription = (
    taskId: GiveawayTaskResponseDto["id"],
    description: GiveawayTaskResponseDto["description"],
  ) => {
    setTaskDescriptions((prev) => ({ ...prev, [taskId]: description }));
  };

  const validDates =
    startsAt != null && endsAt != null && endsAt.getTime() > startsAt.getTime();
  const validNewTasks = newTasks.every(
    (task) =>
      task.description.trim().length > 0 &&
      parseInt(task.entries, 10) > 0 &&
      isValidTaskUrl(task.url),
  );
  const validTaskDescriptions = giveaway.tasks.every(
    (task) => (taskDescriptions[task.id] ?? task.description).trim().length > 0,
  );

  const isValid =
    validDates &&
    winnerCount > 0 &&
    languageCode.length > 0 &&
    prizes.length > 0 &&
    prizes.every((p) => p.quantity > 0) &&
    validNewTasks &&
    validTaskDescriptions;

  const handleSave = () => {
    if (!isValid || startsAt == null || endsAt == null) return;

    const payload: UpdateGiveawayRequestDto = {
      startsAt,
      endsAt,
      winnerCount,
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

    const taskUpdates = giveaway.tasks.flatMap((task) => {
      const description = taskDescriptions[task.id]?.trim();
      return description && description !== task.description
        ? [{ id: task.id, description }]
        : [];
    });

    if (taskUpdates.length > 0) payload.taskUpdates = taskUpdates;

    updateGiveaway.mutate(
      { giveawayId: giveaway.id, data: payload },
      { onSuccess: () => setNewTasks([]) },
    );
  };

  return (
    <div className="space-y-6">
      <Card className="border border-border bg-overlay p-6">
        <h4 className="mb-4 text-sm font-bold text-white">Schedule</h4>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DateTimeField
            label="Starts at"
            value={startsAt}
            onChange={setStartsAt}
          />
          <DateTimeField label="Ends at" value={endsAt} onChange={setEndsAt} />
          <Field label="Winners">
            <NumberField
              aria-label="Winners"
              className="w-full"
              minValue={1}
              step={1}
              value={winnerCount}
              onChange={(value) =>
                setWinnerCount(Number.isNaN(value) ? 1 : Math.max(1, value))
              }
            >
              <NumberField.Group className={NUMBER_FIELD_GROUP_CLASS}>
                <NumberField.Input className="w-full text-xs" />
              </NumberField.Group>
            </NumberField>
          </Field>
          <LanguageField value={languageCode} onChange={setLanguageCode} />
        </div>
        {startsAt && endsAt && !validDates ? (
          <p className="mt-3 rounded border border-warning/30 bg-warning/10 px-2.5 py-1.5 text-[11px] text-warning">
            End time must be after the start time.
          </p>
        ) : null}
      </Card>

      <Card className="border border-border bg-overlay p-6">
        <div className="mb-4 flex items-center gap-2">
          <GiftIcon className="text-accent" size={18} />
          <h4 className="text-sm font-bold text-white">Prizes</h4>
          <span className="text-xs text-muted">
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

      <Card className="border border-border bg-overlay p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ListChecksIcon className="text-accent" size={18} />
            <h4 className="text-sm font-bold text-white">Entry tasks</h4>
          </div>
          <Button
            className="h-9 shrink-0 bg-default font-medium text-white"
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
              className="space-y-2 rounded-md border border-border bg-background px-3 py-2.5"
            >
              <div className="flex items-center gap-3">
                <TextField
                  aria-label={`${TASK_TYPE_LABELS[task.type]} description`}
                  className="min-w-0 flex-1"
                  value={taskDescriptions[task.id] ?? task.description}
                  onChange={(value) => setTaskDescription(task.id, value)}
                >
                  <Input
                    className={FIELD_INPUT_CLASS}
                    placeholder="Description (e.g. Like our latest video)"
                    type="text"
                  />
                </TextField>
                <span className="shrink-0 text-xs font-semibold text-accent">
                  +{task.entries}
                </span>
              </div>
              <span className="block truncate text-[11px] text-muted">
                {TASK_TYPE_LABELS[task.type]} · {task.url}
              </span>
            </div>
          ))}
        </div>

        {!validTaskDescriptions ? (
          <p className="mt-3 rounded border border-warning/30 bg-warning/10 px-2.5 py-1.5 text-[11px] text-warning">
            Task descriptions can't be empty.
          </p>
        ) : null}

        <p className="mt-3 text-[11px] text-muted">
          Only the description can be edited. Type, link and entries are locked
          and tasks can't be removed, users may have already completed them.
        </p>

        {newTasks.length > 0 ? (
          <div className="mt-4">
            <TaskRowsEditor
              rowClassName="border-border"
              tasks={newTasks}
              onChange={updateNewTask}
              onRemove={removeNewTask}
            />
          </div>
        ) : null}
      </Card>

      <Button
        className="h-12 w-full bg-accent font-medium text-white"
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
  const [selectedId, setSelectedId] = useState<
    GiveawayResponseDto["id"] | null
  >(null);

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
        <Card className="border border-border bg-overlay p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-lg bg-accent-soft p-2">
              <TrophyIcon className="text-accent" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">Giveaways</h3>
              <p className="text-sm text-muted">
                Select a giveaway to edit its schedule, prizes, and tasks
              </p>
            </div>
          </div>

          {isPending ? (
            <div className="flex items-center justify-center py-12">
              <Spinner color="current" size="sm" />
              <span className="ml-3 text-sm text-muted">Loading...</span>
            </div>
          ) : isError ? (
            <div className="py-12 text-center text-sm text-danger">
              Failed to load giveaways
            </div>
          ) : giveaways.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted">
              No giveaways yet, create one from the Create tab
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
                      "flex w-full items-center gap-3 rounded-md border border-border bg-background px-4 py-3 text-left transition-colors hover:bg-surface",
                      isSelected && "border-accent bg-surface-secondary",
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
                      <span className="text-[11px] text-muted">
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
                  className="mt-1 w-full bg-default font-medium text-white"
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
