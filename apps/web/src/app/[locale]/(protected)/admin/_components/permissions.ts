import type { Role } from "@bloxswaps/database";

export const hasRoleAccess = (
  allowedRoles: Role[] | undefined,
  userRoles: Role[],
): boolean => {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  return allowedRoles.some((role) => userRoles.includes(role));
};

export const filterByRoles = <T extends { allowedRoles?: Role[] }>(
  items: T[],
  userRoles: Role[],
): T[] => items.filter((item) => hasRoleAccess(item.allowedRoles, userRoles));
