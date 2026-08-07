"use client";

import type {
  CreateGiveawayRequestDto,
  GiveawayItemRequestDto,
} from "@bloxswaps/dto";
import { Alert, Button, Card, NumberField } from "@heroui/react";
import {
  CheckCircleIcon,
  GiftIcon,
  PlusIcon,
  TrophyIcon,
} from "@phosphor-icons/react";
import { useAdminItemsQuery } from "@web/src/hooks/admin/useAdminItemsQuery";
import { useCreateGiveaway } from "@web/src/hooks/admin/useAdminMutations";
import { motion } from "motion/react";
import { type ReactNode, useMemo, useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import { DateTimeField, Field } from "../fields";
import { isValidTaskUrl } from "./giveaway-form.shared";
import {
  EMPTY_TASK,
  LanguageField,
  NUMBER_FIELD_GROUP_CLASS,
  type PrizeDraft,
  PrizePicker,
  type TaskDraft,
  TaskRowsEditor,
} from "./giveaway-form-fields";

function SectionCard({
  step,
  title,
  description,
  action,
  children,
}: {
  step: string;
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="gap-5 border border-border/50 bg-overlay p-6">
      <Card.Header>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <span className="text-sm font-bold tabular-nums text-accent/80">
              {step}
            </span>
            <div className="space-y-0.5">
              <Card.Title className="text-base font-semibold text-white">
                {title}
              </Card.Title>
              <Card.Description className="text-sm text-gray-400">
                {description}
              </Card.Description>
            </div>
          </div>
          {action}
        </div>
      </Card.Header>
      <Card.Content>{children}</Card.Content>
    </Card>
  );
}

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
      className="space-y-6 pb-4"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <SectionCard
          step="01"
          title="Details"
          description="Schedule the giveaway window and how many winners are drawn."
        >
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
            <p className="mt-3 text-xs text-warning">
              End time must be after the start time.
            </p>
          ) : null}
        </SectionCard>
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <SectionCard
          step="02"
          title="Prizes"
          description="Pick the items winners receive and set quantities."
        >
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
        </SectionCard>
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <SectionCard
          step="03"
          title="Entry tasks"
          description="Each completed task grants its entry count toward the draw."
          action={
            <Button
              className="h-9 shrink-0 border border-accent/30 bg-overlay font-medium text-white"
              size="sm"
              onPress={addTask}
            >
              <PlusIcon size={16} />
              Add task
            </Button>
          }
        >
          <TaskRowsEditor
            minRows={1}
            tasks={tasks}
            onChange={updateTask}
            onRemove={removeTask}
          />
        </SectionCard>
      </motion.div>

      {attemptedSubmit && validationIssues.length > 0 ? (
        <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>Finish these before publishing</Alert.Title>
              <Alert.Description>
                <ul className="mt-1 space-y-1">
                  {validationIssues.map((issue) => (
                    <li key={issue} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1 shrink-0 rounded-full bg-current" />
                      {issue}
                    </li>
                  ))}
                </ul>
              </Alert.Description>
            </Alert.Content>
          </Alert>
        </motion.div>
      ) : null}

      <div className="sticky bottom-4 z-10 flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-overlay px-4 py-3">
        {isFormValid ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
            <CheckCircleIcon size={16} weight="fill" />
            Ready to publish
          </span>
        ) : (
          <span className="text-sm text-gray-400">
            {validationIssues.length}{" "}
            {validationIssues.length === 1 ? "item" : "items"} left to finish
          </span>
        )}
        <Button
          className="h-10 bg-accent font-medium text-white"
          isPending={createGiveaway.isPending}
          onPress={handleSubmit}
        >
          {({ isPending }) => (
            <>
              {isPending ? null : <GiftIcon size={16} />}
              {isPending ? "Creating..." : "Create giveaway"}
            </>
          )}
        </Button>
      </div>
    </motion.div>
  );
}
