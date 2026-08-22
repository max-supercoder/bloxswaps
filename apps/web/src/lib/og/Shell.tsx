import { BG, CARD_PADDING } from "./constants";

export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: CARD_PADDING,
        background: BG,
        color: "#fff",
        fontFamily: "Rubik, sans-serif",
      }}
    >
      {children}
    </div>
  );
}
