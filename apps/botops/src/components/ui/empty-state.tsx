import type { ReactNode } from "react";
import { Panel } from "./panel";

export function EmptyState({
  message,
  children,
}: {
  message: string;
  children?: ReactNode;
}) {
  return (
    <Panel className="flex flex-col items-center gap-3 p-[34px] text-center text-[12px] text-muted">
      <p>{message}</p>
      {children}
    </Panel>
  );
}
