import { Panel } from "./panel";

export function EmptyState({ message }: { message: string }) {
  return (
    <Panel className="p-[34px] text-center text-[12px] text-muted">
      {message}
    </Panel>
  );
}
