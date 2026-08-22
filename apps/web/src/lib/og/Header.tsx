import type { UserProfileResponseDto } from "@bloxswaps/dto";
import CoinValue from "./CoinValue";
import { HEADER_HEIGHT, MUTED } from "./constants";
import { formatValue, type ImageSrc } from "./data";
import SectionLabel from "./SectionLabel";

function Avatar({
  src,
  name,
}: {
  src: ImageSrc;
  name: UserProfileResponseDto["robloxDisplayName"];
}) {
  const frame = {
    width: HEADER_HEIGHT,
    height: HEADER_HEIGHT,
    borderRadius: 16,
    border: "2px solid rgba(255,255,255,0.1)",
  };

  if (src) {
    return (
      <img
        src={src}
        width={HEADER_HEIGHT}
        height={HEADER_HEIGHT}
        alt="avatar"
        style={frame}
      />
    );
  }

  return (
    <div
      style={{
        ...frame,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(255,255,255,0.06)",
        fontSize: 36,
        fontWeight: 700,
      }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

export default function Header({
  profile,
  avatarSrc,
  coinSrc,
  valueLabel,
}: {
  profile: UserProfileResponseDto;
  avatarSrc: ImageSrc;
  coinSrc: string;
  valueLabel: string;
}) {
  const name = profile.robloxDisplayName || profile.robloxUsername;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: HEADER_HEIGHT,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <Avatar src={avatarSrc} name={name} />
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span
            style={{
              fontSize: 40,
              fontWeight: 700,
              letterSpacing: -0.5,
              maxWidth: 560,
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
            }}
          >
            {name}
          </span>
          <span style={{ fontSize: 22, color: MUTED }}>
            @{profile.robloxUsername}
          </span>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 4,
        }}
      >
        <SectionLabel>{valueLabel}</SectionLabel>
        <CoinValue
          coinSrc={coinSrc}
          value={formatValue(profile.totalInventoryValue)}
          size={44}
        />
      </div>
    </div>
  );
}
