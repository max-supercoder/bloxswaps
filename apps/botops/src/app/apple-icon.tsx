import { ImageResponse } from "next/og";

// iOS uses this for the home-screen icon, and it must be a PNG — which is also the install that
// Safari requires before it will deliver a push notification at all.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// The same activity-bar mark as icon.svg, built from divs because this renders through satori
const BARS = [
  { height: 46, opacity: 0.55 },
  { height: 92, opacity: 1 },
  { height: 69, opacity: 0.8 },
];

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        alignItems: "flex-end",
        background: "#06080D",
        display: "flex",
        gap: 13,
        height: "100%",
        justifyContent: "center",
        paddingBottom: 44,
        width: "100%",
      }}
    >
      {BARS.map((bar) => (
        <div
          key={bar.height}
          style={{
            background: "#EA384D",
            borderRadius: 13,
            height: bar.height,
            opacity: bar.opacity,
            width: 26,
          }}
        />
      ))}
    </div>,
    size,
  );
}
