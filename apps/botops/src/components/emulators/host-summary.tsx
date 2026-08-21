import { FingerprintLine } from "@botops/src/components/emulators/fingerprint";
import { Panel } from "@botops/src/components/ui/panel";
import { pluralize } from "@botops/src/lib/format";
import type { EmulatorInventory } from "@botops/src/types/emulator";
import type { HostState } from "@botops/src/types/host-state";
import type { Severity } from "@botops/src/types/severity";
import { cn } from "@heroui/react";
import { FingerprintIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

// Spelled out in full because Tailwind never sees an interpolated `text-${token}` class name
const TONE_CLASS: Record<Severity, string> = {
  ok: "text-foreground",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
};

function Fact({
  label,
  value,
  note,
  tone = "ok",
}: {
  label: string;
  value: ReactNode;
  note?: string;
  tone?: Severity;
}) {
  return (
    <div className="min-w-0">
      <div className="font-semibold text-[9.5px] text-muted uppercase tracking-[0.08em]">
        {label}
      </div>
      <div
        className={cn(
          "mt-1 truncate font-bold text-[14px] tabular-nums",
          TONE_CLASS[tone],
        )}
      >
        {value}
      </div>
      {note && <p className="mt-0.5 text-[10.5px] text-muted">{note}</p>}
    </div>
  );
}

export function HostSummary({
  host,
  inventory,
}: {
  host: HostState;
  inventory: EmulatorInventory;
}) {
  const running = inventory.instances.filter(
    (instance) => instance.running,
  ).length;
  const drifted = inventory.instances.filter(
    (instance) => instance.fingerprintOk === false,
  ).length;
  // No account has claimed these, so there is nothing for them to be wrong against yet
  const unclaimed = inventory.instances.filter(
    (instance) => instance.fingerprintOk === null,
  ).length;

  return (
    <Panel
      icon={<FingerprintIcon className="flex-none text-muted" size={16} />}
      meta={`${host.ip} · read at ${new Date(inventory.readAt).toLocaleTimeString("en-GB")}`}
      title={`${host.label} — MuMu instances`}
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-grid p-pane">
        <Fact label="Windows hostname" value={inventory.hostname} />
        <Fact
          label="Instances"
          note={`${running} running`}
          value={inventory.instances.length}
        />
        <Fact
          label="Fingerprint drift"
          note={
            drifted === 0
              ? "Every claimed index wears its account's device"
              : "Delta reads the fingerprint — a drifted clone is not usable"
          }
          tone={drifted === 0 ? "ok" : "danger"}
          value={drifted}
        />
        <Fact
          label="Unclaimed"
          note="Parked clones and the Template — no account on them to drift from"
          tone="unknown"
          value={unclaimed}
        />
        <Fact
          label="Next free index"
          note={`MuMu will not run an instance above ${inventory.maxIndex}`}
          tone={inventory.nextFreeIndex === null ? "warn" : "ok"}
          value={inventory.nextFreeIndex ?? "Full"}
        />
      </div>

      <div className="flex flex-col gap-1.5 border-separator border-t px-pane py-[11px]">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-[9.5px] text-muted uppercase tracking-[0.08em]">
            Template fingerprint
          </span>
          <span className="font-mono text-[10.5px] text-muted">
            index {inventory.template.index}
          </span>
          <span className="ml-auto text-[10.5px] text-muted">
            what every one of the{" "}
            {pluralize(inventory.instances.length, "instance")} here was cut
            from
          </span>
        </div>
        <FingerprintLine fingerprint={inventory.template} />
        <p className="text-[10.5px] text-muted leading-[1.45]">
          Every host has its own Template, and it is only what a clone is cut
          from. An index an account has claimed is stamped with that account's
          device and is meant to differ from this.
        </p>
      </div>

      <div className="border-separator border-t px-pane py-2">
        <span className="font-mono text-[10.5px] text-muted">
          {inventory.mumuDir}
        </span>
      </div>
    </Panel>
  );
}
