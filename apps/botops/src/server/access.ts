import { env } from "@botops/env.mts";
import { canRun } from "@botops/src/lib/access";
import type { BotCommandName } from "@botops/src/types/bot-command";
import type { Operator } from "@botops/src/types/operator";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { RouteError } from "./errors";

const ASSERTION_HEADER = "Cf-Access-Jwt-Assertion";
const EMAIL_HEADER = "Cf-Access-Authenticated-User-Email";

// RFC 2606 reserves .invalid, so this address can never be delivered to and can never be a real
// Access identity. It renders in the sidebar footer, where it has to read as obviously fake.
const DEV_OPERATOR_EMAIL = "local-dev@botops.invalid";

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

const getJwks = (teamDomain: string) => {
  jwks ??= createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
  return jwks;
};

const parseEmailList = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

// apps/api owns Prisma, but User has no email column and no endpoint maps an Access identity to
// User.roles, so the operator list is an env allowlist until one exists. See the handoff notes.
const resolveRole = (email: Operator["email"]): Operator["role"] => {
  if (parseEmailList(env.BOTOPS_ADMIN_EMAILS).includes(email)) return "admin";
  if (parseEmailList(env.BOTOPS_MODERATOR_EMAILS).includes(email)) {
    return "moderator";
  }
  return "none";
};

export const verifyAccess = async (headers: Headers): Promise<Operator> => {
  const { CF_ACCESS_TEAM_DOMAIN, CF_ACCESS_AUD } = env;

  // No Cloudflare sits in front of the origin on localhost, so without this branch the console
  // layout and every route 500 and no screen opens at all. `next build` hard-codes NODE_ENV to
  // "production", so a deployed bundle cannot reach it — a custom flag could be set in production
  // by mistake, this cannot. Both Access vars being absent is the second gate: set them and the
  // real verification runs even in dev.
  if (
    process.env.NODE_ENV === "development" &&
    !CF_ACCESS_TEAM_DOMAIN &&
    !CF_ACCESS_AUD
  ) {
    const allowlisted = resolveRole(DEV_OPERATOR_EMAIL);
    // Admin by default so every screen is explorable; put the address in BOTOPS_MODERATOR_EMAILS to
    // see what a moderator sees.
    const role = allowlisted === "none" ? "admin" : allowlisted;

    console.warn(
      `botops: NOT AUTHENTICATED — Cloudflare Access is unconfigured, so this request runs as the local development operator ${DEV_OPERATOR_EMAIL} with the ${role} role.`,
    );

    return { email: DEV_OPERATOR_EMAIL, local: true, role };
  }

  if (!CF_ACCESS_TEAM_DOMAIN || !CF_ACCESS_AUD) {
    throw new RouteError(
      "CF_ACCESS_TEAM_DOMAIN and CF_ACCESS_AUD must be set — this origin serves live fleet state and cannot run unauthenticated",
      500,
    );
  }

  const assertion = headers.get(ASSERTION_HEADER);
  if (!assertion) {
    throw new RouteError(
      `Missing ${ASSERTION_HEADER} — reach the console through Cloudflare Access`,
      401,
    );
  }

  const { payload } = await jwtVerify(
    assertion,
    getJwks(CF_ACCESS_TEAM_DOMAIN),
    { issuer: CF_ACCESS_TEAM_DOMAIN, audience: CF_ACCESS_AUD },
  ).catch((error: unknown) => {
    throw new RouteError(
      `Cloudflare Access assertion rejected: ${error instanceof Error ? error.message : "unknown error"}`,
      401,
    );
  });

  if (typeof payload.email !== "string") {
    throw new RouteError(
      "Cloudflare Access assertion carries no email claim",
      401,
    );
  }
  const email = payload.email.toLowerCase();

  // The header is what the rest of the stack reads, so it has to agree with the signed claim —
  // trusting it on its own would make the identity spoofable by anything that reaches the origin.
  const headerEmail = headers.get(EMAIL_HEADER)?.toLowerCase();
  if (headerEmail && headerEmail !== email) {
    throw new RouteError(
      `${EMAIL_HEADER} does not match the signed Access identity`,
      401,
    );
  }

  return { email, local: false, role: resolveRole(email) };
};

export const assertCanRun = (operator: Operator, command: BotCommandName) => {
  if (canRun(operator.role, command)) return;
  throw new RouteError(
    `${operator.email} has the ${operator.role} role, which cannot run ${command}`,
    403,
  );
};
