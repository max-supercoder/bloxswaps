"use client";

import { Kbd, Modal } from "@heroui/react";
import { KeyboardIcon } from "@phosphor-icons/react";

const SHORTCUTS = [
  { key: "⌘K", what: "Command palette — every action, every bot" },
  { key: "esc", what: "Close whatever is open" },
  { key: "?", what: "This panel" },
  { key: "tab", what: "Walk every control in order" },
  { key: "space", what: "Toggle the focused checkbox or button" },
];

export function KeyboardPanel({ onClose }: { onClose: () => void }) {
  return (
    <Modal.Backdrop isOpen onOpenChange={onClose} variant="blur">
      <Modal.Container
        className="w-full max-w-[400px] data-[entering=true]:animate-none"
        placement="center"
      >
        <Modal.Dialog className="animate-bo-pop rounded-lg border border-border">
          <Modal.CloseTrigger />

          <Modal.Header className="flex-row items-center gap-2.5">
            <KeyboardIcon className="flex-none text-muted" size={16} />
            <Modal.Heading className="text-[13px] font-bold">
              Keyboard
            </Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex flex-col gap-2.5">
            {SHORTCUTS.map((shortcut) => (
              <div
                className="flex items-center gap-2.5 text-xs"
                key={shortcut.key}
              >
                <Kbd className="min-w-[52px] justify-center">
                  {shortcut.key}
                </Kbd>
                <span className="text-muted">{shortcut.what}</span>
              </div>
            ))}
            <p className="mt-1 text-[11px] leading-[1.5] text-muted">
              Everything on this page is reachable by Tab, and every control
              keeps a visible focus ring.
            </p>
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
