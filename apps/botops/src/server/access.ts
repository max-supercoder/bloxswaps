import { env } from "@botops/env.mts";
import {
  GROUP_CLAIM_NAMES,
  ROLE_BY_IDENTITY_CENTER_GROUP,
} from "@botops/src/constants/access";
import { canRun } from "@botops/src/lib/access";
import type { BotCommandName } from "@botops/src/types/bot-command";
import type { Operator } from "@botops/src/types/operator";
import { importSPKI, type JWTPayload, jwtVerify, type KeyLike } from "jose";
import { RouteError } from "./errors";

// Signed by the load balancer once Cognito has federated the sign-in to Identity Center
const DATA_HEADER = "x-amzn-oidc-data";
const IDENTITY_HEADER = "x-amzn-oidc-identity";

// The ALB signs ES256 and publishes the matching public key per region, keyed by the token's kid
const ALB_KEY_ALGORITHM = "ES256";
const albKeyUrl = (region: string, kid: string) =>
  `https://public-keys.auth.elb.${region}.amazonaws.com/${kid}`;

// RFC 2606 reserves .invalid, so this can never collide with a real Identity Center identity
const DEV_OPERATOR_EMAIL = "local-dev@botops.invalid";

const keyCache = new Map<string, Promise<KeyLike>>();

const getAlbKey = (region: string, kid: string) => {
  const cached = keyCache.get(kid);
  if (cached) return cached;

  const pending = fetch(albKeyUrl(region, kid))
    .then(async (response) => {
      if (!response.ok) {
        throw new RouteError(
          `The load balancer's public key ${kid} could not be fetched (${response.status})`,
          401,
        );
      }
      return importSPKI(await response.text(), ALB_KEY_ALGORITHM);
    })
    .catch((error: unknown) => {
      // A failed fetch must not stay cached, or one blip locks the console out until a restart
      keyCache.delete(kid);
      throw error;
    });

  keyCache.set(kid, pending);
  return pending;
};

// Group names arrive as an array, a lone string, or a bracketed list depending on the mapping
const readGroups = (payload: JWTPayload): string[] => {
  const claim = GROUP_CLAIM_NAMES.map((name) => payload[name]).find(
    (value) => value !== undefined,
  );

  if (Array.isArray(claim)) return claim.map(String);
  if (typeof claim !== "string") return [];
  return claim
    .replace(/^\[|\]$/g, "")
    .split(",")
    .map((group) => group.trim())
    .filter(Boolean);
};

// Most privileged group wins, so adding someone to Administrators is enough on its own
const resolveRole = (groups: string[]): Operator["role"] => {
  const roles = groups
    .map((group) => ROLE_BY_IDENTITY_CENTER_GROUP[group])
    .filter(Boolean);
  if (roles.includes("admin")) return "admin";
  return roles[0] ?? "none";
};

export const verifyAccess = async (headers: Headers): Promise<Operator> => {
  const { AWS_REGION, BOTOPS_ALB_ARN } = env;

  // No load balancer on localhost; `next build` pins NODE_ENV=production so a deploy can't reach this
  if (process.env.NODE_ENV === "development" && !BOTOPS_ALB_ARN) {
    console.warn(
      `botops: NOT AUTHENTICATED — no load balancer is configured, so this request runs as the local development operator ${DEV_OPERATOR_EMAIL} with the admin role.`,
    );
    return { email: DEV_OPERATOR_EMAIL, local: true, role: "admin" };
  }

  if (!BOTOPS_ALB_ARN) {
    throw new RouteError(
      "BOTOPS_ALB_ARN must be set — this origin serves live fleet state and cannot run unauthenticated",
      500,
    );
  }

  const assertion = headers.get(DATA_HEADER);
  if (!assertion) {
    throw new RouteError(
      `Missing ${DATA_HEADER} — reach the console through the load balancer, not the task directly`,
      401,
    );
  }

  const { payload } = await jwtVerify(
    assertion,
    (header) => {
      // Without this any load balancer in the region could mint a token this endpoint would trust
      if (header.signer !== BOTOPS_ALB_ARN) {
        throw new RouteError(
          "The assertion was signed by a different load balancer",
          401,
        );
      }
      if (!header.kid) {
        throw new RouteError("The assertion names no signing key", 401);
      }
      return getAlbKey(AWS_REGION, header.kid);
    },
    { algorithms: [ALB_KEY_ALGORITHM] },
  ).catch((error: unknown) => {
    if (error instanceof RouteError) throw error;
    throw new RouteError(
      `Load balancer assertion rejected: ${error instanceof Error ? error.message : "unknown error"}`,
      401,
    );
  });

  if (typeof payload.email !== "string") {
    throw new RouteError("The assertion carries no email claim", 401);
  }

  // The header is spoofable on its own, so it has to agree with the signed claim
  const headerIdentity = headers.get(IDENTITY_HEADER);
  if (headerIdentity && payload.sub && headerIdentity !== payload.sub) {
    throw new RouteError(
      `${IDENTITY_HEADER} does not match the signed identity`,
      401,
    );
  }

  const groups = readGroups(payload);
  const role = resolveRole(groups);

  // Names only, never values: a locked-out operator is almost always a claim that never arrived,
  // and without this the only symptom is a blank console with nothing to explain it.
  if (role === "none") {
    console.warn(
      `botops: no operator role for ${payload.email} — groups seen: [${groups.join(", ")}], claims present: [${Object.keys(payload).join(", ")}]`,
    );
  }

  return { email: payload.email.toLowerCase(), local: false, role };
};

export const assertAdmin = (operator: Operator, action: string) => {
  if (operator.role === "admin") return;
  throw new RouteError(
    `${operator.email} has the ${operator.role} role, which cannot do this: ${action}`,
    403,
  );
};

export const assertCanRun = (operator: Operator, command: BotCommandName) => {
  if (canRun(operator.role, command)) return;
  throw new RouteError(
    `${operator.email} has the ${operator.role} role, which cannot run ${command}`,
    403,
  );
};
