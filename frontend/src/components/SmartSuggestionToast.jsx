import { useEffect, useState } from "react";
import PartnerStrategyPanel from "./PartnerStrategyPanel";
import { formatPlaceName } from "../utils/placeFormat";

const MODE_EMOJIS = {
  multimodal: "🚕🚇",
  cab: "🚕",
  metro: "🚇",
  bmtc: "🚌",
  car: "🚘",
  walk: "🚶",
};

/**
 * Floating glowing notification popups for journey-aware Smart Partner Suggestions.
 * Ignored or auto-expired popups remain stored in the header "Smart Suggestions" button.
 */
export function SmartSuggestionToast({
  notifications = [],
  onApply,
  onDismiss,
  onDismissAll,
  onOpenDrawer,
  themeColors: C,
  isMobile = false,
}) {
  const [hovered, setHovered] = useState(false);

  // Auto-store unread popups after 18s unless user hovers to read
  useEffect(() => {
    if (!notifications.length || hovered) return undefined;
    const timer = setTimeout(() => {
      onDismiss?.(notifications[0].id);
    }, 18000);
    return () => clearTimeout(timer);
  }, [notifications, hovered, onDismiss]);

  if (!notifications || notifications.length === 0) return null;

  const visible = notifications.slice(0, 2);
  const extraCount = Math.max(0, notifications.length - visible.length);

  return (
    <div
      role="region"
      aria-label="Smart mobility suggestion notifications"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: "fixed",
        top: isMobile ? 66 : 74,
        right: isMobile ? 10 : 18,
        zIndex: 9500,
        width: isMobile ? "calc(100vw - 20px)" : 390,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        pointerEvents: "none",
      }}
    >
      {visible.map((item, idx) => {
        const accent = item.color || "#7c3aed";
        const emoji = MODE_EMOJIS[item.mode] || "✨";

        return (
          <div
            key={item.id || idx}
            className="journey-glow-card"
            style={{
              pointerEvents: "auto",
              borderRadius: 18,
              padding: "13px 14px",
              background: C?.card === "#ffffff" ? "rgba(255,255,255,0.97)" : "rgba(15, 19, 34, 0.96)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
              border: `1.5px solid ${accent}66`,
              boxShadow: `0 0 28px ${accent}33, 0 14px 36px rgba(0, 0, 0, 0.28)`,
              animation: "fadeIn 0.28s ease-out both",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {/* Header Row */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                <span
                  style={{
                    fontSize: 9.5,
                    fontWeight: 900,
                    letterSpacing: "0.05em",
                    color: accent,
                    background: `${accent}18`,
                    padding: "3px 8px",
                    borderRadius: 999,
                    whiteSpace: "nowrap",
                  }}
                >
                  {emoji} {item.partner_tag || "SMART SUGGESTION"}
                </span>
                {item.badge && (
                  <span
                    style={{
                      fontSize: 9.5,
                      fontWeight: 900,
                      color: "#ffffff",
                      background: `linear-gradient(135deg, ${accent}, #ec4899)`,
                      padding: "2px 8px",
                      borderRadius: 999,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </div>

              <button
                onClick={() => onDismiss?.(item.id)}
                title="Ignore — saves inside Smart Suggestions button"
                style={{
                  background: "none",
                  border: "none",
                  color: C?.muted || "#94a3b8",
                  cursor: "pointer",
                  fontSize: 14,
                  lineHeight: 1,
                  padding: "2px 5px",
                  borderRadius: 6,
                  fontFamily: "inherit",
                }}
              >
                ✕
              </button>
            </div>

            {/* Message */}
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 900, color: C?.text || "#f8fafc", lineHeight: 1.35 }}>
                {item.headline}
              </div>
              <div style={{ fontSize: 11, color: C?.muted || "#94a3b8", marginTop: 3, lineHeight: 1.35 }}>
                {item.detail}
              </div>
            </div>

            {/* Footer Actions */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, paddingTop: 4 }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: C?.muted || "#94a3b8" }}>
                {item.partner_name || "BengaluruGo Partner"}
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  onClick={() => onDismiss?.(item.id)}
                  style={{
                    background: C?.surface || "rgba(255,255,255,0.06)",
                    color: C?.muted || "#94a3b8",
                    border: `1px solid ${C?.border2 || "rgba(148,163,184,0.25)"}`,
                    borderRadius: 8,
                    padding: "5px 10px",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  Ignore
                </button>
                <button
                  onClick={() => {
                    onApply?.(item);
                    onDismiss?.(item.id);
                  }}
                  style={{
                    background: `linear-gradient(135deg, ${accent}, #7c3aed)`,
                    color: "#ffffff",
                    border: "none",
                    borderRadius: 8,
                    padding: "5px 11px",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                    boxShadow: `0 4px 12px ${accent}44`,
                    fontFamily: "inherit",
                  }}
                >
                  {item.cta_label || "Switch Now"} ✓
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {/* Compact bar when more stored or Dismiss All */}
      {notifications.length > 1 && (
        <div style={{ pointerEvents: "auto", display: "flex", justifyContent: "flex-end", gap: 6 }}>
          {extraCount > 0 && (
            <button
              onClick={onOpenDrawer}
              style={{
                background: "rgba(124, 58, 237, 0.92)",
                color: "#ffffff",
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: 999,
                padding: "4px 11px",
                fontSize: 10.5,
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 4px 14px rgba(124, 58, 237, 0.4)",
                fontFamily: "inherit",
              }}
            >
              +{extraCount} more in Smart Suggestions
            </button>
          )}
          <button
            onClick={onDismissAll}
            style={{
              background: C?.card === "#ffffff" ? "rgba(255,255,255,0.92)" : "rgba(15, 19, 34, 0.92)",
              color: C?.muted || "#cbd5e1",
              border: `1px solid ${C?.border2 || "rgba(148,163,184,0.28)"}`,
              borderRadius: 999,
              padding: "4px 11px",
              fontSize: 10.5,
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Save all to Smart Suggestions ✕
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Full Smart Suggestions modal opened from the top header "Smart Suggestions" button.
 */
export function SmartSuggestionsModal({
  isOpen,
  onClose,
  insights = [],
  selected,
  onApply,
  src,
  dst,
  themeColors: C,
  isMobile = false,
}) {
  if (!isOpen) return null;

  const cleanSrc = formatPlaceName(src, "Your Origin");
  const cleanDst = formatPlaceName(dst, "Your Destination");

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99990,
        background: "rgba(8, 10, 20, 0.72)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isMobile ? 12 : 24,
        animation: "fadeIn 0.2s ease-out",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(780px, 96vw)",
          maxHeight: "88vh",
          overflowY: "auto",
          borderRadius: 24,
          padding: isMobile ? 16 : 22,
          background: C?.bg || "#0c0f1d",
          border: "1.5px solid rgba(168, 85, 247, 0.45)",
          boxShadow: "0 0 42px rgba(124, 58, 237, 0.35), 0 24px 60px rgba(0, 0, 0, 0.55)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <div style={{ fontSize: 17, fontWeight: 900, color: C?.text || "#f8fafc", letterSpacing: "-0.02em" }}>
              ✨ Smart Suggestions
            </div>
            <div style={{ fontSize: 11.5, color: C?.muted || "#94a3b8", marginTop: 2, fontWeight: 600 }}>
              {cleanSrc && cleanDst
                ? `Tailored mode promotions & time-saving strategies for ${cleanSrc} → ${cleanDst}`
                : "Search any route to unlock verified multi-mode promotions & partner savings"}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: C?.surface || "rgba(255,255,255,0.08)",
              border: `1px solid ${C?.border2 || "rgba(148,163,184,0.25)"}`,
              color: C?.text || "#f8fafc",
              borderRadius: 10,
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            ✕ Close
          </button>
        </div>

        {insights.length > 0 ? (
          <PartnerStrategyPanel
            insights={insights}
            selected={selected}
            onApplyInsight={(item) => {
              onApply?.(item);
              onClose?.();
            }}
            themeColors={C}
            isMobile={isMobile}
          />
        ) : (
          <div
            style={{
              borderRadius: 16,
              padding: "28px 20px",
              textAlign: "center",
              background: C?.card || "#13172b",
              border: `1px dashed ${C?.border2 || "rgba(148,163,184,0.3)"}`,
            }}
          >
            <div style={{ fontSize: 30, marginBottom: 8 }}>🚀</div>
            <div style={{ fontSize: 14, fontWeight: 800, color: C?.text || "#f8fafc" }}>
              No active journey suggestions yet
            </div>
            <div style={{ fontSize: 12, color: C?.muted || "#94a3b8", marginTop: 6, maxWidth: 460, marginInline: "auto", lineHeight: 1.45 }}>
              Plan a trip between any two places in Bengaluru. We&apos;ll pop up verified savings across Cab + Metro Feeder, Namma Metro, BMTC Fleet, and EV / Own Vehicle—and store them right here whenever you ignore them.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
