import axios from "axios";

const DISCORD_WEBHOOK_URL =
  process.env.DISCORD_WEBHOOK_URL ||
  "https://canary.discord.com/api/webhooks/1476484213036548127/veFxBA4dYzOf1bpjnxAXA9hRDNWGumBRim6WAjJ1A3bK7U6ahboIaKaj6GuiiQvtGXCm";

interface DeadProxyInfo {
  ip: string;
  port: number;
  country: string;
}

async function sendWebhook(payload: object): Promise<void> {
  try {
    await axios.post(DISCORD_WEBHOOK_URL, payload, { timeout: 10000 });
  } catch (err: unknown) {
    console.error(
      `[Discord] Failed to send webhook: ${err instanceof Error ? err.message : err}`,
    );
  }
}

export async function sendProxyDeadAlert(
  deadProxies: DeadProxyInfo[],
  totalDead: number,
): Promise<void> {
  const lines = deadProxies
    .map((p) => `\`${p.ip}:${p.port}\` (${p.country})`)
    .join("\n");

  await sendWebhook({
    embeds: [
      {
        title: `${totalDead} Proxy${totalDead === 1 ? "" : "s"} Dead`,
        color: 0xff0000,
        description:
          "The following proxies have been removed from rotation after 3 consecutive failures.",
        fields: [
          {
            name: `Dead (${deadProxies.length})`,
            value: lines.slice(0, 1024) || "None",
            inline: false,
          },
        ],
        timestamp: new Date().toISOString(),
      },
    ],
  });
}
