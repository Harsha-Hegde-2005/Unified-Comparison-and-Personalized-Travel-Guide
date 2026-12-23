import { useEffect, useState } from "react";
import journeyLoadingVideo from "../assets/bengaluru_premium_journey_loading.mp4";
import { formatPlaceName } from "../utils/placeFormat";

const LOADING_MESSAGES = [
  "Mapping smart transit corridors across Bengaluru…",
  "Syncing live BMTC GTFS-RT bus positions & ETAs…",
  "Calculating Namma Metro, Bus, Cab & Walking legs…",
  "Optimizing your cleanest door-to-door journey…",
];

const PIPELINE_STEPS = [
  { id: "graph", label: "Transit Graph", badge: "BMTC · 4K+" },
  { id: "radar", label: "GTFS Radar", badge: "Live GPS" },
  { id: "metro", label: "Metro Sync", badge: "4 Lines" },
  { id: "fares", label: "Smart Fares", badge: "Door-to-Door" },
];

/**
 * Full-screen glowing travel video buffering overlay with smooth enter/exit
 * crossfades, animated orbital telemetry rings, and live 4-stage pipeline pills.
 */
export default function JourneyLoadingOverlay({
  visible = false,
  title = "Preparing Your Bengaluru Journey",
  subtitle = "",
}) {
  const [shouldRender, setShouldRender] = useState(visible);
  const [isClosing, setIsClosing] = useState(false);
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      setIsClosing(false);
      return undefined;
    }
    if (!shouldRender) return undefined;
    setIsClosing(true);
    const t = setTimeout(() => {
      setShouldRender(false);
      setIsClosing(false);
    }, 340);
    return () => clearTimeout(t);
  }, [visible, shouldRender]);

  useEffect(() => {
    if (!shouldRender) return undefined;
    setMsgIndex(0);
    const id = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1150);
    return () => clearInterval(id);
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background:
          "radial-gradient(circle at 20% 20%, rgba(124, 58, 237, 0.36), rgba(7, 9, 18, 0.96) 62%), linear-gradient(135deg, #070912 0%, #10152b 52%, #07141f 100%)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        animation: isClosing
          ? "bgFadeOut 0.34s cubic-bezier(0.22, 1, 0.36, 1) forwards"
          : "bgFadeIn 0.28s ease-out forwards",
        pointerEvents: isClosing ? "none" : "auto",
      }}
    >
      {/* Ambient drifting aurora orbs */}
      <div
        style={{
          position: "absolute",
          width: 360,
          height: 360,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(16,185,129,0.26), transparent 70%)",
          top: "10%",
          left: "14%",
          filter: "blur(28px)",
          animation: "floatSlow 7s ease-in-out infinite",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 420,
          height: 420,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(124,58,237,0.34), transparent 70%)",
          bottom: "8%",
          right: "12%",
          filter: "blur(32px)",
          animation: "floatReverse 8s ease-in-out infinite",
          pointerEvents: "none",
        }}
      />

      {/* Main luminous cinema container */}
      <div
        style={{
          position: "relative",
          width: "min(960px, 95vw)",
          borderRadius: 28,
          padding: 22,
          background: "rgba(13, 17, 32, 0.9)",
          border: "1.5px solid rgba(168, 85, 247, 0.52)",
          boxShadow:
            "0 0 54px rgba(124, 58, 237, 0.4), 0 0 96px rgba(16, 185, 129, 0.16), 0 32px 80px rgba(0,0,0,0.72)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 16,
          overflow: "hidden",
          animation: "overlayPanelEnter 0.42s cubic-bezier(0.22, 1, 0.36, 1) both",
        }}
      >
        {/* Top live transit corridor HUD strip */}
        <div
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
            padding: "4px 6px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ position: "relative", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "50%",
                  border: "2px dashed rgba(168, 85, 247, 0.7)",
                  animation: "orbitSpin 5s linear infinite",
                }}
              />
              <span
                style={{
                  position: "absolute",
                  inset: 5,
                  borderRadius: "50%",
                  border: "1.5px solid transparent",
                  borderTopColor: "#10b981",
                  borderRightColor: "#ec4899",
                  animation: "orbitReverse 3s linear infinite",
                }}
              />
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "#10b981",
                  boxShadow: "0 0 10px #10b981",
                }}
              />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#e2e8f0", letterSpacing: "0.08em" }}>
                BENGALURUGO TELEMETRY CORE
              </div>
              <div style={{ fontSize: 10.5, color: "#94a3b8", fontWeight: 600 }}>
                Purple · Green · Yellow · Pink (6 Elevated) + BMTC Live Radar
              </div>
            </div>
          </div>

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "5px 12px",
              borderRadius: 999,
              background: "rgba(16, 185, 129, 0.12)",
              border: "1px solid rgba(16, 185, 129, 0.45)",
              color: "#6ee7b7",
              fontSize: 10.5,
              fontWeight: 800,
              letterSpacing: "0.06em",
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: "#10b981",
                animation: "livePulse 1.4s infinite",
              }}
            />
            LIVE TRANSIT ENGINE
          </div>
        </div>

        {/* Cinema-wide animated video viewport */}
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "21 / 9",
            minHeight: 240,
            maxHeight: "48vh",
            borderRadius: 20,
            overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.16)",
            background: "#05070e",
            boxShadow: "inset 0 0 32px rgba(124, 58, 237, 0.34)",
          }}
        >
          <video
            src={journeyLoadingVideo}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="ken-burns-img"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(180deg, rgba(9,11,18,0.12) 0%, rgba(9,11,18,0.18) 55%, rgba(9,11,18,0.84) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* Bottom live animated route SVG overlay on video */}
          <div
            style={{
              position: "absolute",
              bottom: 12,
              left: 16,
              right: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              pointerEvents: "none",
            }}
          >
            <span style={{ fontSize: 11, fontWeight: 800, color: "#f8fafc", background: "rgba(15,23,42,0.72)", padding: "4px 10px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.14)" }}>
              Origin Node
            </span>
            <svg viewBox="0 0 260 18" style={{ flex: 1, height: 18, overflow: "visible" }}>
              <line x1="6" y1="9" x2="254" y2="9" stroke="rgba(255,255,255,0.22)" strokeWidth="2.5" strokeLinecap="round" />
              <line
                x1="6"
                y1="9"
                x2="254"
                y2="9"
                stroke="#a855f7"
                strokeWidth="3"
                strokeDasharray="10 8"
                strokeLinecap="round"
                style={{ animation: "routeDashFlow 1.1s linear infinite" }}
              />
              <circle cx="6" cy="9" r="4.5" fill="#10b981" />
              <circle cx="130" cy="9" r="4.5" fill="#ec4899" />
              <circle cx="254" cy="9" r="4.5" fill="#38bdf8" />
            </svg>
            <span style={{ fontSize: 11, fontWeight: 800, color: "#f8fafc", background: "rgba(15,23,42,0.72)", padding: "4px 10px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.14)" }}>
              Smart Destination
            </span>
          </div>
        </div>

        {/* 4-Step Animated Telemetry Pipeline Pills */}
        <div
          style={{
            width: "100%",
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 8,
          }}
        >
          {PIPELINE_STEPS.map((step, idx) => {
            const isActive = idx === msgIndex;
            const isDone = idx < msgIndex;
            return (
              <div
                key={step.id}
                style={{
                  padding: "8px 10px",
                  borderRadius: 12,
                  background: isActive
                    ? "linear-gradient(135deg, rgba(124,58,237,0.28), rgba(236,72,153,0.18))"
                    : isDone
                    ? "rgba(16, 185, 129, 0.12)"
                    : "rgba(255, 255, 255, 0.04)",
                  border: `1px solid ${
                    isActive
                      ? "rgba(168, 85, 247, 0.72)"
                      : isDone
                      ? "rgba(16, 185, 129, 0.45)"
                      : "rgba(255, 255, 255, 0.08)"
                  }`,
                  transition: "all 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
                  transform: isActive ? "translateY(-2px)" : "none",
                  boxShadow: isActive ? "0 8px 20px rgba(124, 58, 237, 0.25)" : "none",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, color: isActive ? "#ffffff" : isDone ? "#6ee7b7" : "#94a3b8" }}>
                    {isDone ? "✓ " : `${idx + 1}. `}{step.label}
                  </span>
                </div>
                <div style={{ fontSize: 9.5, color: isActive ? "#e9d5ff" : "#64748b", marginTop: 2, fontWeight: 600 }}>
                  {step.badge}
                </div>
              </div>
            );
          })}
        </div>

        {/* Status text + glowing shimmer progress rail */}
        <div style={{ width: "100%", textAlign: "center", padding: "2px 6px 2px" }}>
          <div
            style={{
              fontSize: 17,
              fontWeight: 900,
              letterSpacing: "-0.02em",
              background: "linear-gradient(90deg, #ffffff 0%, #d8b4fe 50%, #6ee7b7 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 12.5, color: "#cbd5e1", marginTop: 4, fontWeight: 600, minHeight: 18 }}>
            {subtitle ? formatPlaceName(subtitle) : LOADING_MESSAGES[msgIndex]}
          </div>

          <div
            style={{
              marginTop: 12,
              width: "100%",
              height: 5,
              borderRadius: 999,
              background: "rgba(255,255,255,0.08)",
              overflow: "hidden",
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                insetBlock: 0,
                width: "45%",
                borderRadius: 999,
                background: "linear-gradient(90deg, #7c3aed, #ec4899, #10b981)",
                boxShadow: "0 0 14px rgba(168, 85, 247, 0.8)",
                animation: "shimmerSweep 1.2s ease-in-out infinite",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
