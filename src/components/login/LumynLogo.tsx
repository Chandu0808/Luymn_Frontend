import lumynLogo from "../../assets/lumyn-logo.png";

export function LumynLogo({ size = 150 }: { size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <img
        src={lumynLogo}
        alt="Lumyn"
        width={size}
        height={size}
        style={{ display: "block", objectFit: "contain" }}
      />
      <span
        style={{
          fontFamily: "Inter, sans-serif",
          fontSize: size * 0.5,
          fontWeight: 600,
          color: "#1A1A1A",
        }}
      >
        Lumyn
      </span>
    </div>
  );
}
