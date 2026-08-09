import {
  DescribeGroupCommand,
  GetUserIdCommand,
  IdentitystoreClient,
  ListGroupMembershipsForMemberCommand,
} from "@aws-sdk/client-identitystore";
import { env } from "@botops/env.mts";
import type { Operator } from "@botops/src/types/operator";

// Identity Center cannot put group membership in a SAML assertion, so the signed email is resolved
// against the directory instead. Membership still lives only in AWS.
const MEMBERSHIP_TTL_MS = 60_000;

let client: IdentitystoreClient | undefined;

const getClient = () => {
  client ??= new IdentitystoreClient({ region: env.IDENTITY_CENTER_REGION });
  return client;
};

// Group names never change in practice, so this is worth keeping for the life of the process
const groupNames = new Map<string, string>();
const memberships = new Map<
  Operator["email"],
  { groups: string[]; readAt: number }
>();

const describeGroup = async (
  identityStoreId: string,
  groupId: string,
): Promise<string> => {
  const cached = groupNames.get(groupId);
  if (cached) return cached;

  const { DisplayName } = await getClient().send(
    new DescribeGroupCommand({
      IdentityStoreId: identityStoreId,
      GroupId: groupId,
    }),
  );
  const name = DisplayName ?? groupId;
  groupNames.set(groupId, name);
  return name;
};

/**
 * The Identity Center groups this operator belongs to. Throws rather than returning an empty list
 * when the directory cannot be read — an unreadable directory is not the same as no membership,
 * and treating it as such would silently strip everyone's role.
 */
export const readOperatorGroups = async (
  email: Operator["email"],
): Promise<string[]> => {
  const identityStoreId = env.IDENTITY_STORE_ID;
  if (!identityStoreId) {
    throw new Error("IDENTITY_STORE_ID must be set to resolve operator roles");
  }

  const cached = memberships.get(email);
  if (cached && Date.now() - cached.readAt < MEMBERSHIP_TTL_MS) {
    return cached.groups;
  }

  const { UserId } = await getClient().send(
    new GetUserIdCommand({
      IdentityStoreId: identityStoreId,
      AlternateIdentifier: {
        UniqueAttribute: {
          AttributePath: "emails.value",
          AttributeValue: email,
        },
      },
    }),
  );
  if (!UserId) throw new Error(`No Identity Center user for ${email}`);

  const { GroupMemberships } = await getClient().send(
    new ListGroupMembershipsForMemberCommand({
      IdentityStoreId: identityStoreId,
      MemberId: { UserId },
    }),
  );

  const groups = await Promise.all(
    (GroupMemberships ?? [])
      .map((membership) => membership.GroupId)
      .filter((groupId): groupId is string => Boolean(groupId))
      .map((groupId) => describeGroup(identityStoreId, groupId)),
  );

  memberships.set(email, { groups, readAt: Date.now() });
  return groups;
};
