"use client";

import type { Impact } from "@botops/src/lib/impact";
import type { ConfirmRequest } from "@botops/src/stores/overlays";
import type { Severity } from "@botops/src/types/severity";
import { Button, cn, Modal } from "@heroui/react";
import type { Icon } from "@phosphor-icons/react";
import {
  InfoIcon,
  QuestionIcon,
  WarningIcon,
  WarningOctagonIcon,
} from "@phosphor-icons/react";

// An unmeasured line reads muted like a benign one, so the icon is what separates "nothing will
// happen here" from "we cannot say what will happen here"
const IMPACT_ICON: Record<Severity, Icon> = {
  ok: InfoIcon,
  warn: WarningIcon,
  danger: WarningOctagonIcon,
  unknown: QuestionIcon,
};

const IMPACT_INK: Record<Severity, string> = {
  ok: "text-muted",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
};

interface ConfirmDialogProps {
  title: ConfirmRequest["title"];
  sub: ConfirmRequest["sub"];
  cta: ConfirmRequest["cta"];
  // Required, not optional: the impact list is the whole point of this dialog.
  impacts: Impact[];
  onCancel: () => void;
  onConfirm: () => void;
}

function ImpactLine({ impact }: { impact: Impact }) {
  const LineIcon = IMPACT_ICON[impact.severity];

  return (
    <div
      className={cn(
        "flex items-start gap-2.5 text-[11.5px] leading-[1.45]",
        IMPACT_INK[impact.severity],
      )}
    >
      <LineIcon className="mt-px flex-none" size={14} />
      <span>{impact.text}</span>
    </div>
  );
}

export function ConfirmDialog({
  title,
  sub,
  cta,
  impacts,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal.Backdrop isOpen onOpenChange={onCancel} variant="blur">
      <Modal.Container
        className="w-full max-w-[470px] data-[entering=true]:animate-none"
        placement="center"
      >
        <Modal.Dialog className="animate-bo-pop rounded-lg border border-border">
          <Modal.Header className="flex-row items-start gap-[11px]">
            <div className="grid size-8 flex-none place-items-center rounded-[9px] bg-accent/15">
              <WarningIcon className="text-accent" size={17} />
            </div>
            <div className="min-w-0">
              <Modal.Heading className="text-[13.5px] font-bold tracking-[-0.005em]">
                {title}
              </Modal.Heading>
              <p className="mt-[3px] text-[11.5px] leading-[1.5] text-muted">
                {sub}
              </p>
            </div>
          </Modal.Header>

          <Modal.Body>
            <div className="mb-2.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted">
              What this touches
            </div>
            <div className="flex flex-col gap-2">
              {impacts.map((impact) => (
                <ImpactLine impact={impact} key={impact.text} />
              ))}
            </div>
          </Modal.Body>

          <Modal.Footer className="flex-row justify-end gap-2">
            <Button onPress={onCancel} size="sm" variant="ghost">
              Cancel
            </Button>
            <Button onPress={onConfirm} size="sm" variant="primary">
              {cta}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
