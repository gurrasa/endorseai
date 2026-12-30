import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const alt = "EndorseAI — Athlete likeness licensing for AI advertising";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        justifyContent: "center",
        padding: 80,
        background: "#fc5028",
        color: "#201f1b",
        overflow: "hidden",
      }}
    >
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: 800 - i * 64,
            height: 800 - i * 64,
            right: -410 + i * 32,
            top: -85 + i * 32,
            borderRadius: "50%",
            border: i === 4 ? "28px solid #201f1b" : "3px solid #fff4db",
          }}
        />
      ))}
      <div style={{ fontSize: 160, fontWeight: 700, letterSpacing: -12 }}>EndorseAI</div>
      <div style={{ fontSize: 48 }}>Athlete likeness for AI advertising</div>
    </div>,
    size,
  );
}
