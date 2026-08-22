import { BRAND_HEIGHT, CARD_BORDER, SECTION_GAP } from "./constants";

export default function Brand({
  logoSrc,
  label,
}: {
  logoSrc: string;
  label: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        height: BRAND_HEIGHT,
        marginTop: SECTION_GAP,
        borderTop: `1px solid ${CARD_BORDER}`,
      }}
    >
      <img src={logoSrc} width={30} height={30} alt="logo" />
      <span
        style={{
          fontSize: 22,
          fontWeight: 600,
          letterSpacing: 0.5,
          color: "rgba(255,255,255,0.7)",
        }}
      >
        {label}
      </span>
    </div>
  );
}
