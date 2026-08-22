import type { UserProfileResponseDto } from "@bloxswaps/dto";
import CoinValue from "./CoinValue";
import { CARD_BG, CARD_BORDER, SECTION_GAP, STATS_HEIGHT } from "./constants";
import { formatValue } from "./data";
import SectionLabel from "./SectionLabel";

function StatCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 8,
        flex: 1,
        padding: "0 22px",
        borderRadius: 16,
        background: CARD_BG,
        border: `1px solid ${CARD_BORDER}`,
      }}
    >
      <SectionLabel>{label}</SectionLabel>
      {children}
    </div>
  );
}

export default function Stats({
  profile,
  coinSrc,
  itemsLabel,
  tradesLabel,
  valueTradedLabel,
}: {
  profile: UserProfileResponseDto;
  coinSrc: string;
  itemsLabel: string;
  tradesLabel: string;
  valueTradedLabel: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        gap: 16,
        height: STATS_HEIGHT,
        marginTop: SECTION_GAP,
      }}
    >
      <StatCard label={itemsLabel}>
        <span style={{ fontSize: 26, fontWeight: 700 }}>
          {profile.inventory.length}
        </span>
      </StatCard>
      <StatCard label={tradesLabel}>
        <span style={{ fontSize: 26, fontWeight: 700 }}>
          {profile.totalCompletedTrades}
        </span>
      </StatCard>
      <StatCard label={valueTradedLabel}>
        <CoinValue
          coinSrc={coinSrc}
          value={formatValue(profile.totalValueTraded)}
          size={26}
        />
      </StatCard>
    </div>
  );
}
