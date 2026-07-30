import { randomBytes } from "node:crypto";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const CMA_BASE = "https://api.contentful.com";

const args = process.argv.slice(2);
const argValue = (name: string) =>
  args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

const organizationId = argValue("org");
const appDefinitionId = argValue("app");
const token = process.env.CONTENTFUL_MANAGEMENT_TOKEN;

if (!organizationId || !appDefinitionId)
  throw new Error(
    "Usage: pnpm contentful:app-secret --org=<organizationId> --app=<appDefinitionId>",
  );
if (!token) throw new Error("CONTENTFUL_MANAGEMENT_TOKEN is not configured");

// Contentful requires exactly 64 characters from /^[0-9a-zA-Z+/=_-]+$/.
const secret = randomBytes(48).toString("base64").slice(0, 64);

const res = await fetch(
  `${CMA_BASE}/organizations/${organizationId}/app_definitions/${appDefinitionId}/signing_secret`,
  {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/vnd.contentful.management.v1+json",
    },
    body: JSON.stringify({ value: secret }),
  },
);

if (!res.ok)
  throw new Error(
    `Failed to set signing secret: ${res.status} ${await res.text()}`,
  );

console.log("Signing secret set. Contentful only shows the last 4 characters");
console.log("again, so store this now as CONTENTFUL_APP_SIGNING_SECRET:\n");
console.log(secret);
