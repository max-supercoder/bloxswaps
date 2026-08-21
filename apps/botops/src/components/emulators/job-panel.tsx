"use client";

import type { Bot } from "@bloxswaps/database";
import {
  FingerprintDiff,
  FingerprintLine,
} from "@botops/src/components/emulators/fingerprint";
import { Panel } from "@botops/src/components/ui/panel";
import {
  PROVISION_STEPS,
  RUNTIME_FINGERPRINT_FIELDS,
} from "@botops/src/constants/emulators";
import { NOT_REPORTED } from "@botops/src/constants/read-model";
import { useProvisionJob } from "@botops/src/hooks/emulators/useEmulatorQueries";
import type {
  ProvisionAction,
  ProvisionJob,
  ProvisionJobState,
  ProvisionResult,
  ProvisionStep,
} from "@botops/src/types/emulator";
import { Button, cn } from "@heroui/react";
import {
  CircleNotchIcon,
  WarningOctagonIcon,
  XIcon,
} from "@phosphor-icons/react";

const STEP_LABELS: Record<ProvisionStep, string> = {
  cloning: "Cloning",
  fingerprinting: "Fingerprinting",
  booting: "Booting",
  configuring: "android_id",
  verifying: "Verifying",
};

const ACTION_LABELS: Record<ProvisionAction, string> = {
  provision: "Create",
  rename: "Rename",
  delete: "Delete",
};

const STATE_LABELS: Record<ProvisionJobState, string> = {
  running: "Running",
  ready: "Ready",
  "fingerprint-mismatch": "Fingerprint mismatch",
  error: "Failed",
};

const STATE_CLASS: Record<ProvisionJobState, string> = {
  running: "text-accent",
  ready: "text-success",
  "fingerprint-mismatch": "text-danger",
  error: "text-danger",
};

type StepTone = "done" | "active" | "failed" | "pending";

const STEP_CLASS: Record<StepTone, string> = {
  done: "border-success/45 text-success",
  active:
    "border-[color:color-mix(in_oklab,var(--accent)_55%,var(--border))] text-accent",
  failed: "border-danger/45 text-danger",
  pending: "border-border text-muted",
};

const stepTone = (
  position: number,
  reached: number,
  state: ProvisionJobState,
): StepTone => {
  if (state === "ready") return "done";
  if (position < reached) return "done";
  if (position > reached) return "pending";
  return state === "running" ? "active" : "failed";
};

function StepRail({ job }: { job: ProvisionJob }) {
  // -1 before the job enters its first step
  const reached = job.step === null ? -1 : PROVISION_STEPS.indexOf(job.step);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {PROVISION_STEPS.map((step, position) => {
        const tone = stepTone(position, reached, job.state);

        return (
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-[7px] border bg-surface px-2 py-[3px] text-[10.5px]",
              STEP_CLASS[tone],
            )}
            key={step}
          >
            {tone === "active" && (
              <CircleNotchIcon
                aria-hidden
                className="animate-bo-spin"
                size={11}
              />
            )}
            {STEP_LABELS[step]}
          </span>
        );
      })}
    </div>
  );
}

// A job the host has never heard of carries no start time — it is a state and a sentence, nothing more
const jobMeta = (job: ProvisionJob) =>
  job.startedAt === null
    ? job.jobId
    : `${job.jobId} · started ${new Date(job.startedAt).toLocaleTimeString("en-GB")}`;

// null is a rename, which never boots the guest — it did not fail the check, it never ran one
const fingerprintLabel = (ok: ProvisionResult["fingerprintOk"]) => {
  if (ok === null) return "Fingerprint not checked";
  return ok
    ? "Wearing the account's device"
    : "Not wearing the account's device";
};

// The host sets adbOk from whether the instance got through boot, adb and android_id at all, so a
// false here is "it never came up" — the reason is in `error`, not necessarily anything about adb
const adbLabel = (ok: ProvisionResult["adbOk"]) => {
  if (ok === null) return "Bring-up not attempted";
  return ok ? "Booted and answered adb" : "Did not come up";
};

const checkClass = (value: ProvisionResult["adbOk"]) => {
  if (value === null) return "text-muted";
  return value ? "text-success" : "text-danger";
};

function JobResult({ result }: { result: ProvisionResult }) {
  return (
    <div className="flex flex-col gap-1.5 border-separator border-b px-pane py-2.5 last:border-b-0">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-bold text-[12.5px]">{result.name}</span>
        <span className="font-mono text-[10.5px] text-muted">
          index {result.index} · adb {result.stablePort}
        </span>
        <span
          className={cn(
            "ms-auto font-semibold text-[10.5px]",
            checkClass(result.fingerprintOk),
          )}
        >
          {fingerprintLabel(result.fingerprintOk)}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-muted">
        <span>
          android_id{" "}
          <span className="font-mono text-foreground">
            {result.androidId ?? NOT_REPORTED}
          </span>
        </span>
        <span className={checkClass(result.adbOk)}>
          {adbLabel(result.adbOk)}
        </span>
      </div>

      {/* The device this one clone was stamped with — no two in a batch share it. A rename or a
          delete never wrote one, and those are exactly the results with no check on them. */}
      {result.fingerprintOk !== null && (
        <FingerprintLine fingerprint={result.fingerprint} />
      )}

      {result.error && (
        <p className="rounded-md border border-danger/45 bg-danger/10 px-2.5 py-2 text-[11px] text-danger leading-[1.45]">
          {result.error}
        </p>
      )}

      {result.fingerprintOk === false && result.runtimeFingerprint && (
        <div className="mt-1 rounded-md border border-danger/45 bg-danger/10 p-2.5">
          <p className="mb-2 text-[11px] text-danger leading-[1.45]">
            Left shut down — do not wire a bot to it. Below is what Android
            reported, not what MuMu's config holds: the config took the
            account's device and the guest did not.
          </p>
          <FingerprintDiff
            actual={result.runtimeFingerprint}
            expected={result.fingerprint}
            fields={RUNTIME_FINGERPRINT_FIELDS}
          />
        </div>
      )}
    </div>
  );
}

interface JobPanelProps {
  ip: Bot["ip"];
  jobId: ProvisionJob["jobId"];
  onClose: () => void;
}

export function JobPanel({ ip, jobId, onClose }: JobPanelProps) {
  const { data: job, error } = useProvisionJob(ip, jobId);

  if (error && !job) {
    return (
      <Panel
        action={
          <Button
            aria-label="Dismiss"
            isIconOnly
            onPress={onClose}
            size="sm"
            variant="ghost"
          >
            <XIcon size={14} />
          </Button>
        }
        meta={jobId}
        title="We cannot read this job"
      >
        <p className="p-pane text-[11.5px] text-muted">
          The host stopped answering for this job, which says nothing about
          whether it is still running there. {error.message}
        </p>
      </Panel>
    );
  }

  if (!job) {
    return (
      <Panel meta={jobId} title="Starting the job">
        <p className="p-pane text-[11.5px] text-muted">
          Waiting for the host to write its first status.
        </p>
      </Panel>
    );
  }

  return (
    <Panel
      action={
        <div className="flex items-center gap-2">
          <span
            className={cn("font-semibold text-[11px]", STATE_CLASS[job.state])}
          >
            {STATE_LABELS[job.state]}
          </span>
          <Button
            aria-label="Dismiss this job"
            isDisabled={job.state === "running"}
            isIconOnly
            onPress={onClose}
            size="sm"
            variant="ghost"
          >
            <XIcon size={14} />
          </Button>
        </div>
      }
      meta={jobMeta(job)}
      title={job.action ? `${ACTION_LABELS[job.action]} job` : "Job"}
    >
      {job.state === "fingerprint-mismatch" && (
        <div className="flex items-start gap-2.5 border-danger/45 border-b bg-danger/10 px-pane py-3">
          <WarningOctagonIcon
            className="mt-px flex-none text-danger"
            size={18}
            weight="fill"
          />
          <div>
            <h3 className="font-bold text-[12.5px] text-danger">
              The clone does not wear its account's device fingerprint
            </h3>
            <p className="mt-1 max-w-[78ch] text-[11.5px] text-muted leading-[1.5]">
              The host re-applied it with the instance shut down and verified a
              second time. It still differs, so the instance was left shut down
              and nothing in this job is ready to use.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2.5 px-pane py-[11px]">
        {/* Only a provision walks the steps; the host still stamps a rename 'configuring' */}
        {job.action === "provision" && <StepRail job={job} />}
        {job.message && (
          <p className="text-[11.5px] text-muted leading-[1.5]">
            {job.message}
          </p>
        )}
      </div>

      {job.results.length > 0 && (
        <div className="border-separator border-t">
          {job.results.map((result) => (
            <JobResult key={result.index} result={result} />
          ))}
        </div>
      )}
    </Panel>
  );
}
