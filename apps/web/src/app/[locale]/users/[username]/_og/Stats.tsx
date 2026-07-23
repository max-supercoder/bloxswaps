import type { UserProfileResponseDto } from "@bloxswaps/dto";
import CoinValue from "./CoinValue";
import { CARD_BG, CARD_BORDER } from "./constants";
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
        gap: 8,
        flex: 1,
        padding: "16px 22px",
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
}: {
  profile: UserProfileResponseDto;
  coinSrc: string;
}) {
  return (
    <div style={{ display: "flex", gap: 16, marginTop: 24 }}>
      <StatCard label="Completed Trades">
        <span style={{ fontSize: 26, fontWeight: 700 }}>
          {profile.totalCompletedTrades}
        </span>
      </StatCard>
      <StatCard label="Value Traded">
        <CoinValue
          coinSrc={coinSrc}
          value={formatValue(profile.totalValueTraded)}
          size={26}
        />
      </StatCard>
    </div>
  );
}
