import { EmptyState } from "@botops/src/components/ui/empty-state";

export default function BotNotFound() {
  return (
    <EmptyState message="No bot with that id is in the read model. Open Fleet and pick one that has reported in." />
  );
}
