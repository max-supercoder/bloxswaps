import { CARD_BORDER } from "./constants";

export default function Brand({ logoSrc }: { logoSrc: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        marginTop: 16,
        paddingTop: 16,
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
        bloxswaps.com
      </span>
    </div>
  );
}
