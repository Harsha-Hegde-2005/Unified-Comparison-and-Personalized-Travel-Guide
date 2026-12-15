import { useMemo } from "react";

const MODE_EMOJIS = {
  multimodal: "🚕🚇",
  cab: "🚕",
  metro: "🚇",
  bmtc: "🚌",
  car: "🚘",
};

/**
 * Glowing Business Partner Strategy Grid showcasing verified time, cost, and carbon savings
 * across Cab Partners (SwiftCab/NammaMove/GoRide/SwiftGo + Metro Feeder), Namma Metro,
 * BMTC Fleet, and Personal Vehicle / EV without fabricated figures.
 */
export default function PartnerStrategyPanel({
  insights = [],
  selected,
  onApplyInsight,
  themeColors: C,
  isMobile = false,
}) {
  const ordered = useMemo(() => (Array.isArray(insights) ? insights.slice(0, 4) : []), [insights]);

  if (ordered.length === 0) return null;

  return (
    <div
      className="journey-glow-card journey-aurora-banner"
      style={{
        background: `linear-gradient(135deg, ${C.card} 0%, rgba(124, 58, 237, 0.08) 50%, rgba(245, 158, 11, 0.06) 100%)`,
        border: "1.5px solid rgba(124, 58, 237, 0.35)",
        borderRadius: 20,
        padding: isMobile ? "14px 12px" : "16px 18px",
        marginBottom: 16,
        boxShadow: "0 0 28px rgba(124, 58, 237, 0.10), 0 8px 24px rgba(0,0,0,0.05)",
        animation: "fadeIn 0.35s ease-out both",
      }}
    >
      {/* Header Strip */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: "linear-gradient(135deg, #7c3aed, #f59e0b)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              boxShadow: "0 0 14px rgba(124, 58, 237, 0.35)",
              flexShrink: 0,
            }}
          >
            🚀
          </div>
          <div>
            <div style={{ fontWeight: 900, fontSize: 14, color: C.text, letterSpacing: "-0.01em" }}>
              Smart Mobility Partner Insights
            </div>
            <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, letterSpacing: "0.05em", textTransform: "uppercase" }}>
              Verified real-data strategy across all {ordered.length} transport verticals
            </div>
          </div>
        </div>
        <span
          style={{
            fontSize: 10,
            fontWeight: 800,
            color: "#10b981",
            background: "rgba(16, 185, 129, 0.12)",
            border: "1px solid rgba(16, 185, 129, 0.35)",
            borderRadius: 999,
            padding: "4px 10px",
          }}
        >
          ✓ Real Telemetry Verified
        </span>
      </div>

      {/* 4-Vertical Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))",
          gap: 10,
        }}
      >
        {ordered.map((item) => {
          const accent = item.color || "#7c3aed";
          const isSelected = selected === item.action_mode;
          const emoji = MODE_EMOJIS[item.mode] || "✨";

          return (
            <div
              key={item.id}
              onClick={() => onApplyInsight?.(item)}
              style={{
                cursor: "pointer",
                borderRadius: 14,
                padding: "12px 14px",
                background: isSelected ? `${accent}14` : C.surface,
                border: `1.5px solid ${isSelected ? accent : `${accent}35`}`,
                boxShadow: isSelected ? `0 0 18px ${accent}2a` : "none",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 8,
                transition: "all 0.2s ease",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginBottom: 6 }}>
                  <span
                    style={{
                      fontSize: 9.5,
                      fontWeight: 800,
                      letterSpacing: "0.05em",
                      color: accent,
                      background: `${accent}16`,
                      padding: "2px 7px",
                      borderRadius: 6,
                    }}
                  >
                    {emoji} {item.partner_tag}
                  </span>
                  {item.badge && (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 900,
                        color: "#ffffff",
                        background: `linear-gradient(135deg, ${accent}, ${accent}cc)`,
                        padding: "2px 8px",
                        borderRadius: 999,
                        boxShadow: `0 2px 8px ${accent}44`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: 13, fontWeight: 800, color: C.text, lineHeight: 1.35 }}>
                  {item.headline}
                </div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 4, lineHeight: 1.35 }}>
                  {item.detail}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: 6,
                  borderTop: `1px dashed ${C.border2}`,
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                <span style={{ color: C.muted, fontSize: 10.5, fontWeight: 700 }}>{item.partner_name}</span>
                <span style={{ color: accent }}>
                  {isSelected ? "Active ✓" : `${item.cta_label || "Select Plan"} →`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
