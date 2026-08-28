import { env } from "@cms/env";
import type { CmsRole, CmsUser } from "@cms/generated/client";
import { prisma } from "@cms/lib/db";
import { importSPKI, type JWTPayload, jwtVerify, type KeyLike } from "jose";
import { headers } from "next/headers";

/**
 * The auth seam. Nobody signs in to the CMS: the load balancer authenticates the person through
 * Cognito federated to Identity Center and injects a signed assertion on every request, and this
 * file checks that signature and reads the email. Mirrors `apps/botops/src/server/access.ts`.
 *
 * SECURITY: sound only if the origin cannot be reached except through the load balancer. A
 * directly addressable origin lets anyone set the header themselves and walk in. The task runs in
 * a private subnet whose security group admits only the load balancer. See README.md.
 */

export interface CmsSession {
  userId: CmsUser["id"];
  name: CmsUser["name"];
  email: CmsUser["email"];
  role: CmsRole;
}

/// The load balancer signs ES256 and publishes the matching public key per region, keyed by kid.
const ALB_KEY_ALGORITHM = "ES256";

/// Set alongside the assertion. Spoofable on its own, so it is only ever read against the claim.
const IDENTITY_HEADER = "x-amzn-oidc-identity";

/// `arn:aws:elasticloadbalancing:<region>:<account>:loadbalancer/...`. Read from the ARN rather
/// than kept in a second variable, so the key is always fetched from the signer's own region.
const albRegion = (albArn: string) => {
  const region = albArn.split(":")[3];
  if (!region)
    throw new Error(`AUTH_ALB_ARN is not a load balancer ARN: ${albArn}`);

  return region;
};

/// Cached per key id: the load balancer rotates keys, and fetching one per request would mean an
/// outbound call per request. A rejected fetch is evicted rather than cached, or one blip locks
/// everyone out until the task restarts.
const keyCache = new Map<string, Promise<KeyLike>>();

const albKey = (region: string, kid: string) => {
  const cached = keyCache.get(kid);
  if (cached) return cached;

  const pending = fetch(
    `https://public-keys.auth.elb.${region}.amazonaws.com/${kid}`,
  )
    .then(async (response) => {
      if (!response.ok)
        throw new Error(
          `The load balancer's public key ${kid} could not be fetched (${response.status})`,
        );

      return importSPKI(await response.text(), ALB_KEY_ALGORITHM);
    })
    .catch((error: unknown) => {
      keyCache.delete(kid);
      throw error;
    });

  keyCache.set(kid, pending);

  return pending;
};

/// Cognito puts the identity in `email`, which Identity Center supplies through the SAML mapping.
interface IdentityClaims {
  email: string;
  name?: string;
}

/**
 * `jwtVerify` checks the signature, not the shape of what was signed, so a validly signed token
 * can still carry an `email` that is a number or an object. Reading one straight into a query
 * would crash on `.split`, and a non-string `name` would break `CmsUser.name`.
 *
 * A token with no usable email is no identity at all, which is an ordinary outcome here. A name
 * that is not a string is merely unusable, so it is dropped and the email supplies one instead.
 */
const asIdentity = (payload: JWTPayload): IdentityClaims | null => {
  if (typeof payload.email !== "string" || !payload.email) return null;

  return {
    email: payload.email,
    name: typeof payload.name === "string" ? payload.name : undefined,
  };
};

/**
 * Returns null when the request carries no usable identity. Callers render a "no access" page — a
 * missing identity is an ordinary outcome, since the load balancer is what turns people away.
 *
 * A *misconfigured* deployment is not that, and throws: treating it as "signed out" would quietly
 * turn the CMS into a locked door with no explanation.
 */
export async function getSession(): Promise<CmsSession | null> {
  const identity = await verifyIdentity();
  if (!identity) return null;

  // Created on first sign-in: whoever the load balancer lets through gets an account, at the lowest
  // role. Granting ADMIN is a separate, deliberate act — see scripts/set-role.mjs.
  const user = await prisma.cmsUser.upsert({
    where: { email: identity.email },
    create: {
      email: identity.email,
      name: identity.name ?? identity.email.split("@")[0] ?? identity.email,
    },
    update: {},
  });

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

async function verifyIdentity(): Promise<IdentityClaims | null> {
  const headerList = await headers();

  // Development has no load balancer in front of it, so there is no assertion to verify. Guarded on
  // NODE_ENV as well as on the variable being set, so a stray value in a deployed environment
  // cannot become a way in.
  if (process.env.NODE_ENV !== "production" && env.AUTH_DEV_EMAIL)
    return { email: env.AUTH_DEV_EMAIL, name: env.AUTH_DEV_NAME };

  // Checked before the header rather than after it: with nothing to verify against, every request
  // falls through to the "no access" page, which looks like a locked door but is an unconfigured
  // app. A dev server legitimately has neither, and (admin)/layout.tsx explains that case.
  if (process.env.NODE_ENV === "production" && !env.AUTH_ALB_ARN)
    throw new Error("AUTH_ALB_ARN is not set — no identity can be verified");

  const albArn = env.AUTH_ALB_ARN;
  if (!albArn) return null;

  const token = headerList.get(env.AUTH_HEADER);
  if (!token) return null;

  const { payload } = await jwtVerify(
    token,
    (header) => {
      // Every load balancer in a region signs with keys from the same endpoint, so without this any
      // of them could mint an assertion this app would trust.
      if (header.signer !== albArn)
        throw new Error(
          "The assertion was signed by a different load balancer",
        );
      if (!header.kid) throw new Error("The assertion names no signing key");

      return albKey(albRegion(albArn), header.kid);
    },
    { algorithms: [ALB_KEY_ALGORITHM] },
  );

  // Only ever used to reject, never to establish who the person is: the header is unsigned, so a
  // disagreement means something rewrote it, while its absence proves nothing either way.
  const claimed = headerList.get(IDENTITY_HEADER);
  if (claimed && payload.sub && claimed !== payload.sub)
    throw new Error(`${IDENTITY_HEADER} does not match the signed identity`);

  return asIdentity(payload);
}
