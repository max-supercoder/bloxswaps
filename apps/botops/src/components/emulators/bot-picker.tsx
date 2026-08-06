"use client";

import type { Bot } from "@bloxswaps/database";
import { formatHostPort } from "@botops/src/lib/format";
import type { BotState } from "@botops/src/types/bot-state";
import { ComboBox, Input, ListBox } from "@heroui/react";

/**
 * Picks a bot by typing. A plain Select means scrolling a roster of fifty to find one number, and
 * the wiring it currently has is worth seeing while choosing — so each row carries its ip and port,
 * and both are searchable alongside the name.
 */
export function BotPicker({
  bots,
  botId,
  onPick,
  label,
  placeholder = "Type a bot name or number",
}: {
  bots: BotState[];
  botId: Bot["id"] | null;
  onPick: (botId: Bot["id"]) => void;
  label: string;
  placeholder?: string;
}) {
  const ordered = [...bots].sort((left, right) =>
    left.name.localeCompare(right.name, undefined, { numeric: true }),
  );

  return (
    <ComboBox
      aria-label={label}
      className="w-full"
      onSelectionChange={(key) => {
        if (key !== null && key !== undefined) onPick(String(key));
      }}
      selectedKey={botId}
    >
      <ComboBox.InputGroup className="h-9">
        <Input className="text-[11.5px]" placeholder={placeholder} />
        <ComboBox.Trigger className="text-muted" />
      </ComboBox.InputGroup>
      <ComboBox.Popover className="rounded-md border border-border bg-overlay">
        <ListBox>
          {ordered.map((candidate) => (
            <ListBox.Item
              id={candidate.botId}
              key={candidate.botId}
              // Filtering matches this, so the port is searchable as well as the name
              textValue={`${candidate.name} ${formatHostPort(candidate.ip, candidate.adbPort)}`}
            >
              {candidate.name}
              <span className="ms-1.5 font-mono text-[10.5px] text-muted">
                {formatHostPort(candidate.ip, candidate.adbPort)}
              </span>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </ComboBox.Popover>
    </ComboBox>
  );
}
