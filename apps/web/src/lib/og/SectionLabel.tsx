import { MUTED } from "./constants";

export default function SectionLabel({ children }: { children: string }) {
  return (
    <span
      style={{
        fontSize: 15,
        color: MUTED,
        textTransform: "uppercase",
        letterSpacing: 1.5,
      }}
    >
      {children}
    </span>
  );
}
