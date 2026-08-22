"use client";

import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import { useOwnedQuantities } from "@web/src/hooks/inventory/useOwnedQuantities";
import { usePublicProfileQuery } from "@web/src/hooks/user/usePublicProfileQuery";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { isAxiosError } from "axios";
import { useTranslations } from "next-intl";
import { useState } from "react";
import InviteState from "./InviteState";
import ItemOwnersPanel from "./ItemOwnersPanel";
import PopularItemsSection from "./PopularItemsSection";
import {
  PROFILE_ACTION_CLASS,
  type ProfileIdentity,
} from "./ProfileHeaderCard";
import { LookedUpProfilePanel, ProfileLoading } from "./ProfilePanel";
import SearchBar, { type SearchMode } from "./SearchBar";
import TrendingSection from "./TrendingSection";

function LookupError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("PAGES.ERROR");

  return (
    <div className="flex flex-col items-center gap-4 py-24 text-center">
      <p className="text-sm text-white/50">{t("SOMETHING_WENT_WRONG")}</p>
      <button className={PROFILE_ACTION_CLASS} type="button" onClick={onRetry}>
        {t("TRY_AGAIN")}
      </button>
    </div>
  );
}

function toIdentity(user: AdminSearchResultRobloxUser): ProfileIdentity {
  return {
    robloxUserId: user.robloxUserId,
    robloxUsername: user.username,
    robloxDisplayName: user.displayName,
    avatarUrl: user.avatarUrl || null,
  };
}

export default function LookupPanel({
  items,
  onOpenLeaderboard,
  selectedUser,
  onSelectUser,
}: {
  items: ValueSheetItemResponseDto[];
  onOpenLeaderboard: () => void;
  selectedUser: ProfileIdentity | null;
  onSelectUser: (identity: ProfileIdentity | null) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER");
  const [mode, setMode] = useState<SearchMode>("items");
  const [selectedItem, setSelectedItem] =
    useState<ValueSheetItemResponseDto | null>(null);
  const ownedQuantities = useOwnedQuantities();

  const {
    data: profile,
    isLoading,
    error,
    refetch,
  } = usePublicProfileQuery(selectedUser?.robloxUserId ?? "");

  const status = isAxiosError(error) ? error.response?.status : undefined;

  function selectItem(item: ValueSheetItemResponseDto) {
    onSelectUser(null);
    setSelectedItem(item);
    setMode("items");
  }

  function selectUser(user: AdminSearchResultRobloxUser) {
    setSelectedItem(null);
    onSelectUser(toIdentity(user));
  }

  // Flipping the search mode drops whatever the previous mode turned up
  function changeMode(next: SearchMode) {
    if (next === mode) return;
    setMode(next);
    setSelectedItem(null);
    onSelectUser(null);
  }

  function results() {
    if (selectedUser) {
      if (isLoading) return <ProfileLoading />;

      // No BloxSwaps account behind the Roblox name — the whole point of the invite pitch
      if (status === 404) return <InviteState />;

      // 403 is a profile the owner hid; anything else is a request that failed
      if (error && status !== 403)
        return <LookupError onRetry={() => refetch()} />;

      return (
        <LookedUpProfilePanel
          identity={selectedUser}
          isPrivate={status === 403}
          profile={profile}
          onBackToResults={() => onSelectUser(null)}
          onOpenLeaderboard={onOpenLeaderboard}
        />
      );
    }

    if (selectedItem) {
      return (
        <ItemOwnersPanel
          item={selectedItem}
          onBack={() => setSelectedItem(null)}
          onOpenProfile={(holder) => onSelectUser(holder)}
        />
      );
    }

    return (
      <>
        <TrendingSection
          items={items}
          ownedQuantities={ownedQuantities}
          onSelectItem={selectItem}
        />
        <PopularItemsSection
          items={items}
          ownedQuantities={ownedQuantities}
          onSelectItem={selectItem}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-bold text-white sm:text-4xl md:text-5xl">
          {t("TITLE")}
        </h1>
        <p className="mt-3 text-sm text-white/50">{t("SUBTITLE")}</p>
      </header>

      <SearchBar
        items={items}
        mode={mode}
        onModeChange={changeMode}
        onSelectItem={selectItem}
        onSelectUser={selectUser}
      />

      {results()}
    </div>
  );
}
