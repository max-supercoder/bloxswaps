export default function CoinValue({
  coinSrc,
  value,
  size: fontSize,
}: {
  coinSrc: string;
  value: string;
  size: number;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <img src={coinSrc} width={fontSize} height={fontSize} alt="coin" />
      <span style={{ fontSize, fontWeight: 700 }}>{value}</span>
    </div>
  );
}
