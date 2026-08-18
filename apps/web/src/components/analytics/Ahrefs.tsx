import { env } from "@web/env.mts";

export default function AhrefsAnalytics() {
  if (!env.NEXT_PUBLIC_AHREFS_ANALYTICS_KEY) return null;

  return (
    <script
      async
      data-key={env.NEXT_PUBLIC_AHREFS_ANALYTICS_KEY}
      src="https://analytics.ahrefs.com/analytics.js"
    />
  );
}
