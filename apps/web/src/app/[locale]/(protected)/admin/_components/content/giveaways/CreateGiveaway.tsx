"use client";

import type {
  CreateGiveawayRequestDto,
  GiveawayItemRequestDto,
} from "@bloxswaps/dto";
import { Button, Card, NumberField } from "@heroui/react";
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
import { isValidTaskUrl } from "./giveaway-form.shared";
import {
  DateTimeField,
  EMPTY_TASK,
  Field,
  LanguageField,
  NUMBER_FIELD_GROUP_CLASS,
  type PrizeDraft,
  PrizePicker,
  type TaskDraft,
  TaskRowsEditor,
} from "./giveaway-form-fields";

export default function CreateGiveaway() {
  const { data: items, isPending: isLoadingItems } = useAdminItemsQuery();
  const createGiveaway = useCreateGiveaway();

  const [startsAt, setStartsAt] = useState<Date | null>(null);
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [winnerCount, setWinnerCount] =
    useState<CreateGiveawayRequestDto["winnerCount"]>(1);
  const [languageCode, setLanguageCode] =
    useState<CreateGiveawayRequestDto["languageCode"]>("en");
  const [prizes, setPrizes] = useState<PrizeDraft[]>([]);
  const [tasks, setTasks] = useState<TaskDraft[]>([{ ...EMPTY_TASK }]);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);

  const itemsMap = useMemo(
    () => new Map((items ?? []).map((item) => [item.id, item] as const)),
    [items],
  );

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

  const updateTask = (index: number, patch: Partial<TaskDraft>) => {
    setTasks((prev) =>
      prev.map((task, i) => (i === index ? { ...task, ...patch } : task)),
    );
  };

  const addTask = () => setTasks((prev) => [...prev, { ...EMPTY_TASK }]);

  const removeTask = (index: number) => {
    setTasks((prev) => prev.filter((_, i) => i !== index));
  };

  const validDates =
    startsAt != null && endsAt != null && endsAt.getTime() > startsAt.getTime();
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
    winnerCount > 0 &&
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
    !(winnerCount > 0) && "Enter at least 1 winner",
    prizes.length === 0 && "Add at least one prize",
    !validTasks &&
      "Every task needs a description, a positive entry count, and a valid http(s) URL",
  ].filter((issue): issue is string => Boolean(issue));

  const handleSubmit = () => {
    setAttemptedSubmit(true);
    if (!isFormValid || startsAt == null || endsAt == null) return;

    const payload: CreateGiveawayRequestDto = {
      startsAt,
      endsAt,
      winnerCount,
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
        setStartsAt(null);
        setEndsAt(null);
        setWinnerCount(1);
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
        <Card className="border border-border/50 bg-overlay p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-lg bg-accent-soft p-2">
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
            <DateTimeField
              label="Starts at"
              value={startsAt}
              onChange={setStartsAt}
            />
            <DateTimeField
              label="Ends at"
              value={endsAt}
              onChange={setEndsAt}
            />
            <Field label="Winners" icon={<TrophyIcon size={14} />}>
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
                  <NumberField.Input
                    className="w-full text-xs"
                    placeholder="1"
                  />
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
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/50 bg-overlay p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-lg bg-accent-soft p-2">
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
        <Card className="border border-border/50 bg-overlay p-6">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-accent-soft p-2">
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
          <div className="rounded-md border border-warning/30 bg-warning/10 p-4">
            <p className="mb-2 text-xs font-semibold text-warning">
              Before you can create this giveaway
            </p>
            <ul className="space-y-1">
              {validationIssues.map((issue) => (
                <li
                  key={issue}
                  className="flex items-start gap-2 text-xs text-warning/90"
                >
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-warning" />
                  {issue}
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      ) : null}

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Button
          className="h-12 w-full bg-accent font-medium text-white transition-colors"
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
