import type { Bot } from "@bloxswaps/database";
import { BotDetail } from "@botops/src/components/bot/bot-detail";

export default async function BotPage({
  params,
}: {
  params: Promise<{ botId: Bot["id"] }>;
}) {
  const { botId } = await params;

  return <BotDetail botId={botId} />;
}
