"use client";

import { GiveawayTaskType } from "@bloxswaps/database";
import type {
  CreateGiveawayRequestDto,
  ItemDetailsQuantityResponseDto,
} from "@bloxswaps/dto";
import { Button, Card, SearchField, Spinner } from "@heroui/react";
import {
  CalendarBlankIcon,
  GiftIcon,
  ListChecksIcon,
  PlusIcon,
  TicketIcon,
  TrashIcon,
  TrophyIcon,
} from "@phosphor-icons/react";
import { useAdminItemsQuery } from "@web/src/hooks/admin/useAdminItemsQuery";
import { useCreateGiveaway } from "@web/src/hooks/admin/useAdminMutations";
import { motion } from "motion/react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import {
  isValidTaskUrl,
  LANGUAGE_OPTIONS,
  TASK_TYPE_LABELS,
} from "./giveaway-form.shared";

interface PrizeRow {
  item: ItemDetailsQuantityResponseDto;
  quantity: number;
}

interface TaskRow {
  type: GiveawayTaskType;
  description: string;
  entries: string;
  url: string;
}

const EMPTY_TASK: TaskRow = {
  type: GiveawayTaskType.YOUTUBE_LIKE,
  description: "",
  entries: "",
  url: "",
};

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is passed in as children
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-bold text-white">
        {icon}
        {label}
      </span>
      {children}
    </label>
  );
}

export default function CreateGiveaway() {
  const { data: items, isPending: isLoadingItems } = useAdminItemsQuery();
  const createGiveaway = useCreateGiveaway();

  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [winnerCount, setWinnerCount] = useState("1");
  const [languageCode, setLanguageCode] = useState("en");
  const [prizes, setPrizes] = useState<PrizeRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([{ ...EMPTY_TASK }]);
  const [search, setSearch] = useState("");
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);

  const filteredItems = useMemo(() => {
    if (!items) return [];
    const query = search.toLowerCase().trim();
    if (!query) return items;
    return items.filter(
      (item) =>
        item.displayName.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query) ||
        item.rarity.toLowerCase().includes(query),
    );
  }, [items, search]);

  const addPrize = (item: ItemDetailsQuantityResponseDto) => {
    setPrizes((prev) =>
      prev.some((p) => p.item.id === item.id)
        ? prev
        : [...prev, { item, quantity: 1 }],
    );
  };

  const setPrizeQuantity = (id: string, quantity: number) => {
    setPrizes((prev) =>
      prev.map((p) => (p.item.id === id ? { ...p, quantity } : p)),
    );
  };

  const removePrize = (id: string) => {
    setPrizes((prev) => prev.filter((p) => p.item.id !== id));
  };

  const updateTask = (index: number, patch: Partial<TaskRow>) => {
    setTasks((prev) =>
      prev.map((task, i) => (i === index ? { ...task, ...patch } : task)),
    );
  };

  const addTask = () => setTasks((prev) => [...prev, { ...EMPTY_TASK }]);

  const removeTask = (index: number) => {
    setTasks((prev) => prev.filter((_, i) => i !== index));
  };

  const startDate = startsAt ? new Date(startsAt) : null;
  const endDate = endsAt ? new Date(endsAt) : null;
  const validDates =
    startDate != null &&
    endDate != null &&
    endDate.getTime() > startDate.getTime();
  const validPrizes = prizes.length > 0 && prizes.every((p) => p.quantity > 0);
  const validTasks =
    tasks.length > 0 &&
    tasks.every(
      (task) =>
        task.description.trim().length > 0 &&
        parseInt(task.entries, 10) > 0 &&
        isValidTaskUrl(task.url),
    );

  const isFormValid =
    validDates &&
    parseInt(winnerCount, 10) > 0 &&
    languageCode.length > 0 &&
    validPrizes &&
    validTasks;

  const validationIssues = [
    !startsAt && "Set a start time",
    !endsAt && "Set an end time",
    startsAt &&
      endsAt &&
      !validDates &&
      "End time must be after the start time",
    !(parseInt(winnerCount, 10) > 0) && "Enter at least 1 winner",
    prizes.length === 0 && "Add at least one prize",
    !validTasks &&
      "Every task needs a description, a positive entry count, and a valid http(s) URL",
  ].filter((issue): issue is string => Boolean(issue));

  const handleSubmit = () => {
    setAttemptedSubmit(true);
    if (!isFormValid || startDate == null || endDate == null) return;

    const payload: CreateGiveawayRequestDto = {
      startsAt: startDate,
      endsAt: endDate,
      winnerCount: parseInt(winnerCount, 10),
      languageCode,
      items: prizes.map((p) => ({
        itemDetailsId: p.item.id,
        quantity: p.quantity,
      })),
      tasks: tasks.map((task) => ({
        type: task.type,
        description: task.description.trim(),
        entries: parseInt(task.entries, 10),
        url: task.url.trim(),
      })),
    };

    createGiveaway.mutate(payload, {
      onSuccess: () => {
        setStartsAt("");
        setEndsAt("");
        setWinnerCount("1");
        setLanguageCode("en");
        setPrizes([]);
        setTasks([{ ...EMPTY_TASK }]);
        setAttemptedSubmit(false);
      },
    });
  };

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-lg bg-linear-to-r from-accent/20 to-[#D31027]/20 p-2">
              <CalendarBlankIcon className="text-accent" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">Details</h3>
              <p className="text-sm text-gray-400">
                Schedule the giveaway window and how many winners are drawn
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Starts at">
              <input
                className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </Field>
            <Field label="Ends at">
              <input
                className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </Field>
            <Field label="Winners" icon={<TrophyIcon size={14} />}>
              <input
                className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                min="1"
                placeholder="1"
                step="1"
                type="number"
                value={winnerCount}
                onChange={(e) => setWinnerCount(e.target.value)}
              />
            </Field>
            <Field label="Language">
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
            </Field>
          </div>
          {startDate && endDate && !validDates ? (
            <p className="mt-3 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
              End time must be after the start time.
            </p>
          ) : null}
        </Card>
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-lg bg-linear-to-r from-accent/20 to-[#D31027]/20 p-2">
              <GiftIcon className="text-accent" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">Prizes</h3>
              <p className="text-sm text-gray-400">
                Pick the items winners receive and set quantities
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <SearchField
                aria-label="Search items by name, type, or rarity"
                className="w-full"
                fullWidth
                value={search}
                variant="secondary"
                onChange={setSearch}
              >
                <SearchField.Group className="flex h-11 items-center rounded-md border border-border/50 bg-background transition-colors focus-within:border-accent/70">
                  <SearchField.SearchIcon className="ms-3 h-4 w-4 text-gray-500" />
                  <SearchField.Input
                    className="min-w-0 flex-1 bg-transparent px-3 text-xs text-white placeholder:text-gray-500/70 outline-none"
                    placeholder="Search items by name, type, or rarity..."
                  />
                  {search ? (
                    <SearchField.ClearButton
                      aria-label="Clear search"
                      className="me-2 h-6 w-6 rounded text-gray-400 transition-colors hover:text-white"
                      onPress={() => setSearch("")}
                    />
                  ) : null}
                </SearchField.Group>
              </SearchField>

              <div className="max-h-[360px] overflow-y-auto rounded-md border border-border/40 bg-background">
                {isLoadingItems ? (
                  <div className="flex items-center justify-center py-12">
                    <Spinner color="current" size="sm" />
                    <span className="ml-3 text-sm text-gray-400">
                      Loading items...
                    </span>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="py-12 text-center text-sm text-gray-500">
                    {search ? "No items match your search" : "No items found"}
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const isSelected = prizes.some(
                      (p) => p.item.id === item.id,
                    );
                    return (
                      <button
                        key={item.id}
                        className={`flex w-full items-center gap-3 border-b border-border/20 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-surface/30 ${
                          isSelected
                            ? "border-l-2 border-l-accent bg-surface/40"
                            : ""
                        }`}
                        type="button"
                        onClick={() => addPrize(item)}
                      >
                        {item.image ? (
                          <Image
                            alt={item.displayName}
                            className="rounded bg-overlay object-contain"
                            height={36}
                            src={item.image}
                            width={36}
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-white">
                            {item.displayName}
                          </span>
                          <span className="text-[11px] text-gray-500">
                            {item.rarity} · {item.type}
                          </span>
                        </div>
                        {isSelected ? (
                          <span className="shrink-0 text-[10px] font-semibold text-accent">
                            ADDED
                          </span>
                        ) : (
                          <PlusIcon
                            className="shrink-0 text-gray-500"
                            size={16}
                          />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-3">
              {prizes.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-gray-500">
                  <TrophyIcon className="mb-3 opacity-30" size={48} />
                  <p className="text-sm">Select items to add them as prizes</p>
                </div>
              ) : (
                prizes.map((prize) => (
                  <div
                    key={prize.item.id}
                    className="flex items-center gap-3 rounded-md border border-border/40 bg-background p-3"
                  >
                    {prize.item.image ? (
                      <Image
                        alt={prize.item.displayName}
                        className="rounded bg-overlay object-contain"
                        height={40}
                        src={prize.item.image}
                        width={40}
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-white">
                        {prize.item.displayName}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {prize.item.rarity} · {prize.item.type}
                      </span>
                    </div>
                    <input
                      aria-label={`Quantity for ${prize.item.displayName}`}
                      className="w-16 rounded-md border border-border/50 bg-overlay px-2 py-1.5 text-center text-xs text-white outline-none focus:border-accent/70"
                      min="1"
                      step="1"
                      type="number"
                      value={prize.quantity}
                      onChange={(e) =>
                        setPrizeQuantity(
                          prize.item.id,
                          Math.max(1, parseInt(e.target.value, 10) || 1),
                        )
                      }
                    />
                    <Button
                      isIconOnly
                      aria-label="Remove prize"
                      className="h-8 w-8 min-w-0 border border-border/50 bg-overlay text-red-400 hover:bg-red-500/10"
                      size="sm"
                      onPress={() => removePrize(prize.item.id)}
                    >
                      <TrashIcon size={15} />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </Card>
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-linear-to-r from-accent/20 to-[#D31027]/20 p-2">
                <ListChecksIcon className="text-accent" size={20} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Entry tasks
                </h3>
                <p className="text-sm text-gray-400">
                  Each completed task grants its entry count toward the draw
                </p>
              </div>
            </div>
            <Button
              className="h-9 shrink-0 border border-accent/30 bg-overlay font-medium text-white"
              size="sm"
              onPress={addTask}
            >
              <PlusIcon size={16} />
              Add task
            </Button>
          </div>

          <div className="space-y-3">
            {tasks.map((task, index) => {
              const urlInvalid =
                task.url.trim().length > 0 && !isValidTaskUrl(task.url);
              return (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: rows have no stable id
                  key={index}
                  className="grid grid-cols-1 gap-3 rounded-md border border-border/40 bg-background p-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,2fr)_90px_auto]"
                >
                  <select
                    aria-label="Task type"
                    className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                    value={task.type}
                    onChange={(e) =>
                      updateTask(index, {
                        type: e.target.value as GiveawayTaskType,
                      })
                    }
                  >
                    {Object.values(GiveawayTaskType).map((type) => (
                      <option key={type} value={type}>
                        {TASK_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>

                  <div className="space-y-1.5">
                    <input
                      className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                      placeholder="Description (e.g. Like our latest video)"
                      type="text"
                      value={task.description}
                      onChange={(e) =>
                        updateTask(index, { description: e.target.value })
                      }
                    />
                    <input
                      className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                      placeholder="https://..."
                      type="url"
                      value={task.url}
                      onChange={(e) =>
                        updateTask(index, { url: e.target.value })
                      }
                    />
                    {urlInvalid ? (
                      <span className="text-[11px] text-red-400">
                        Must be a valid URL starting with http(s)://
                      </span>
                    ) : null}
                  </div>

                  <div className="relative self-start">
                    <TicketIcon
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-accent"
                      size={14}
                    />
                    <input
                      aria-label="Entries"
                      className="w-full rounded-md border border-border/50 bg-background px-3 py-2.5 pl-7 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70"
                      min="1"
                      placeholder="10"
                      step="1"
                      type="number"
                      value={task.entries}
                      onChange={(e) =>
                        updateTask(index, { entries: e.target.value })
                      }
                    />
                  </div>

                  <Button
                    isIconOnly
                    aria-label="Remove task"
                    className="h-10 w-10 min-w-0 self-start border border-border/50 bg-overlay text-red-400 hover:bg-red-500/10 disabled:opacity-40"
                    isDisabled={tasks.length === 1}
                    size="sm"
                    onPress={() => removeTask(index)}
                  >
                    <TrashIcon size={16} />
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      </motion.div>

      {attemptedSubmit && validationIssues.length > 0 ? (
        <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
          <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-300">
              Before you can create this giveaway
            </p>
            <ul className="space-y-1">
              {validationIssues.map((issue) => (
                <li
                  key={issue}
                  className="flex items-start gap-2 text-xs text-amber-200/90"
                >
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-amber-400" />
                  {issue}
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      ) : null}

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Button
          className="h-12 w-full border border-accent/30 bg-linear-to-r from-accent to-red-600 font-medium text-white shadow-lg transition-all hover:shadow-accent/30"
          isPending={createGiveaway.isPending}
          onPress={handleSubmit}
        >
          {({ isPending }) => (
            <>
              {isPending ? null : <GiftIcon size={18} />}
              {isPending ? "Creating..." : "Create Giveaway"}
            </>
          )}
        </Button>
      </motion.div>
    </motion.div>
  );
}
