"use client";

import type { NotificationStatus } from "@botops/src/hooks/notifications/useNotifications";
import { useNotifications } from "@botops/src/hooks/notifications/useNotifications";
import { Button, cn, Popover } from "@heroui/react";
import type { Icon } from "@phosphor-icons/react";
import {
  BellIcon,
  BellRingingIcon,
  BellSlashIcon,
} from "@phosphor-icons/react";

const WHAT_IS_SENT =
  "a bot goes down, a cookie stops working, or a host is in trouble";

const STATUS_ICON: Record<NotificationStatus, Icon> = {
  reading: BellIcon,
  unavailable: BellSlashIcon,
  "install-first": BellSlashIcon,
  blocked: BellSlashIcon,
  unconfigured: BellSlashIcon,
  unreadable: BellSlashIcon,
  off: BellIcon,
  on: BellRingingIcon,
};

// The bell is the only thing on screen until the popover is opened, so the state rides on its label
const STATUS_LABEL: Record<NotificationStatus, string> = {
  reading: "checking this browser",
  unavailable: "not available in this browser",
  "install-first": "the console has to be installed first",
  blocked: "blocked by this browser",
  unconfigured: "not set up on this console",
  unreadable: "could not be checked",
  off: "off for this device",
  on: "on for this device",
};

const STATUS_BODY: Record<NotificationStatus, string> = {
  reading: "Checking what this browser can do.",
  unavailable:
    "This browser has no push support, so nothing can be delivered to it. Chrome, Edge and Firefox on desktop all have it.",
  "install-first":
    "Safari only delivers notifications to an installed console. Add it to your Home Screen on iOS or to your Dock on macOS, open it from there, and turn this on again.",
  blocked:
    "This browser is refusing notifications for the console. Allow them in its own site settings — a page cannot ask twice once it has been told no.",
  unconfigured:
    "The console has no push keys (WEB_PUSH_PUBLIC_KEY), so it can send nothing to anyone.",
  unreadable: "The console could not be asked whether push is set up.",
  off: `Nothing is sent to this device. Turn it on and it is told when ${WHAT_IS_SENT} — with the console closed.`,
  on: `This device is told when ${WHAT_IS_SENT}, with the console closed. Every browser opts in on its own, so your other machines are unaffected.`,
};

export function NotificationToggle() {
  const { status, detail, isBusy, isTesting, enable, disable, sendTest } =
    useNotifications();

  const StatusIcon = STATUS_ICON[status];

  return (
    <Popover>
      <Button
        aria-label={`Notifications — ${STATUS_LABEL[status]}`}
        className={cn(
          "size-7 rounded-[7px] border border-border bg-surface text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]",
          status === "on" && "text-accent",
        )}
        isIconOnly
        size="sm"
        variant="ghost"
      >
        <StatusIcon size={15} />
      </Button>

      <Popover.Content className="w-[286px]" placement="bottom end">
        <Popover.Dialog className="flex flex-col gap-2.5">
          <Popover.Heading className="font-bold text-[12.5px]">
            Notifications
          </Popover.Heading>

          <p className="text-[11.5px] text-muted leading-[1.5]">
            {STATUS_BODY[status]}
          </p>

          {detail && (
            <p className="text-[11px] text-danger leading-[1.5]">{detail}</p>
          )}

          {status === "off" && (
            <Button
              isPending={isBusy}
              onPress={() => enable()}
              size="sm"
              variant="primary"
            >
              Turn on for this device
            </Button>
          )}

          {status === "on" && (
            <div className="flex items-center gap-1.5">
              <Button
                isPending={isTesting}
                onPress={() => sendTest()}
                size="sm"
                variant="secondary"
              >
                Send test
              </Button>
              <Button
                isPending={isBusy}
                onPress={() => disable()}
                size="sm"
                variant="ghost"
              >
                Turn off
              </Button>
            </div>
          )}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
