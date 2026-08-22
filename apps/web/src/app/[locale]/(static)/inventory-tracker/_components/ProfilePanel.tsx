"use client";

import type { UserProfileResponseDto } from "@bloxswaps/dto";
import { Spinner } from "@heroui/react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { PREVIEW_LOCKED_INVENTORY, PREVIEW_VALUE_HISTORY } from "../constants";
import ExportInventoryButton from "./ExportInventoryButton";
import PrivateInventoryState, {
  LockedInventoryState,
} from "./HiddenInventoryState";
import InventorySection from "./InventorySection";
import ProfileHeaderCard, {
  CopyProfileLinkButton,
  PROFILE_ACTION_CLASS,
  type ProfileIdentity,
} from "./ProfileHeaderCard";
import VisibilityMenu from "./VisibilityMenu";

// recharts measures the DOM, so a server pass renders nothing and only costs bundle weight
const InventoryValueChart = dynamic(() => import("./InventoryValueChart"), {
  ssr: false,
});

export function ProfileLoading() {
  return (
    <div className="flex justify-center py-24">
      <Spinner color="danger" size="lg" />
    </div>
  );
}

/** The full profile — header, value history, and the item grid. */
export default function ProfilePanel({
  actions,
  profile,
}: {
  actions: ReactNode;
  profile: UserProfileResponseDto;
}) {
  const inventory = profile.inventory ?? [];

  return (
    <div className="flex flex-col gap-6">
      <ProfileHeaderCard
        actions={actions}
        identity={profile}
        itemCount={inventory.length}
        totalCompletedTrades={profile.totalCompletedTrades ?? 0}
        totalInventoryValue={profile.totalInventoryValue}
        totalValueTraded={profile.totalValueTraded}
      />
      {PREVIEW_VALUE_HISTORY && (
        <InventoryValueChart
          itemCount={inventory.length}
          totalValue={profile.totalInventoryValue}
        />
      )}
      <InventorySection inventory={inventory} />
    </div>
  );
}

/** Own profile — adds the visibility control and the image export. */
export function OwnProfilePanel({
  profile,
}: {
  profile: UserProfileResponseDto;
}) {
  return (
    <ProfilePanel
      actions={
        <>
          <ExportInventoryButton
            itemCount={profile.inventory.length}
            robloxUsername={profile.robloxUsername}
          />
          <VisibilityMenu robloxUserId={profile.robloxUserId} />
        </>
      }
      profile={profile}
    />
  );
}

/** A profile reached through search — the owner may have it hidden. */
export function LookedUpProfilePanel({
  identity,
  isPrivate,
  onBackToResults,
  onOpenLeaderboard,
  profile,
}: {
  identity: ProfileIdentity;
  isPrivate: boolean;
  onBackToResults: () => void;
  onOpenLeaderboard: () => void;
  profile: UserProfileResponseDto | undefined;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.PROFILE");
  const tLocked = useTranslations("PAGES.INVENTORY_TRACKER.LOCKED");
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const actions = (
    <div className="flex w-full justify-between gap-2.5 md:w-auto md:flex-col">
      <button
        className={PROFILE_ACTION_CLASS}
        type="button"
        onClick={onBackToResults}
      >
        {t("BACK_TO_RESULTS")}
      </button>
      <CopyProfileLinkButton robloxUserId={identity.robloxUserId} />
    </div>
  );

  if (isPrivate || !profile) {
    return (
      <div className="flex flex-col gap-6">
        <ProfileHeaderCard
          actions={actions}
          identity={identity}
          itemCount={null}
          totalCompletedTrades={null}
          totalInventoryValue={null}
          totalValueTraded={null}
        />
        {PREVIEW_LOCKED_INVENTORY ? (
          <LockedInventoryState
            error={unlockError}
            isChecking={false}
            // No endpoint checks the password yet, so every attempt comes back wrong
            onUnlock={() => setUnlockError(tLocked("WRONG_PASSWORD"))}
          />
        ) : (
          <PrivateInventoryState
            onBackToResults={onBackToResults}
            onOpenLeaderboard={onOpenLeaderboard}
          />
        )}
      </div>
    );
  }

  return <ProfilePanel actions={actions} profile={profile} />;
}
