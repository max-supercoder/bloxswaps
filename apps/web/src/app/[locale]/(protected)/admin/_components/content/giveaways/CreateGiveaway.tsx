"use client";

import type { CreateGiveawayRequestDto } from "@bloxswaps/dto";
import { Button, Card } from "@heroui/react";
import {
  CalendarBlankIcon,
  GiftIcon,
  ListChecksIcon,
  PlusIcon,
  TrophyIcon,
} from "@phosphor-icons/react";
import { useAdminItemsQuery } from "@web/src/hooks/admin/useAdminItemsQuery";
import { useCreateGiveaway } from "@web/src/hooks/admin/useAdminMutations";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import { isValidTaskUrl, LANGUAGE_OPTIONS } from "./giveaway-form.shared";
import {
  EMPTY_TASK,
  type PrizeDraft,
  PrizePicker,
  type TaskDraft,
  TaskRowsEditor,
} from "./giveaway-form-fields";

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
  const [prizes, setPrizes] = useState<PrizeDraft[]>([]);
  const [tasks, setTasks] = useState<TaskDraft[]>([{ ...EMPTY_TASK }]);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);

  const itemsMap = useMemo(
    () => new Map((items ?? []).map((item) => [item.id, item] as const)),
    [items],
  );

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

  const updateTask = (index: number, patch: Partial<TaskDraft>) => {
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
        itemDetailsId: p.itemDetailsId,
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

          <PrizePicker
            emptyHint="Select items to add them as prizes"
            isLoading={isLoadingItems}
            items={items ?? []}
            itemsMap={itemsMap}
            prizes={prizes}
            onAdd={addPrize}
            onQuantityChange={setPrizeQuantity}
            onRemove={removePrize}
          />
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

          <TaskRowsEditor
            minRows={1}
            tasks={tasks}
            onChange={updateTask}
            onRemove={removeTask}
          />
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
