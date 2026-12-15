import { useEffect, useState } from "react";
import journeyLoadingVideo from "../assets/bengaluru_premium_journey_loading.mp4";
import { formatPlaceName } from "../utils/placeFormat";

const LOADING_MESSAGES = [
  "Mapping smart transit corridors across Bengaluru…",
  "Syncing live BMTC GTFS-RT bus positions & ETAs…",
  "Calculating Namma Metro, Bus, Cab & Walking legs…",
  "Optimizing your cleanest door-to-door journey…",
];

/**
 * Full-screen glowing travel video buffering overlay shown during page reload
 * and active multi-modal journey planning requests.
 */
export default function JourneyLoadingOverlay({
  visible = false,
  title = "Preparing Your Bengaluru Journey",
  subtitle = "",
}) {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (!visible) return undefined;
    const id = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1800);
    return () => clearInterval(id);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background:
          "radial-gradient(circle at 20% 20%, rgba(124, 58, 237, 0.35), rgba(9, 10, 18, 0.96) 60%), linear-gradient(135deg, #090b12 0%, #111528 50%, #0a141d 100%)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        animation: "fadeIn 0.25s ease-out",
      }}
    >
      {/* Ambient glowing orbs */}
      <div
        style={{
          position: "absolute",
          width: 340,
          height: 340,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(16,185,129,0.22), transparent 70%)",
          top: "12%",
          left: "18%",
          filter: "blur(24px)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 380,
          height: 380,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(124,58,237,0.28), transparent 70%)",
          bottom: "10%",
          right: "15%",
          filter: "blur(28px)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "relative",
          width: "min(960px, 95vw)",
          borderRadius: 28,
          padding: 20,
          background: "rgba(15, 19, 34, 0.88)",
          border: "1.5px solid rgba(168, 85, 247, 0.5)",
          boxShadow:
            "0 0 48px rgba(124, 58, 237, 0.36), 0 0 90px rgba(16, 185, 129, 0.16), 0 28px 70px rgba(0,0,0,0.68)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 16,
          overflow: "hidden",
        }}
      >
        {/* Cinema-wide & longer Video frame */}
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "21 / 9",
            minHeight: 280,
            maxHeight: "56vh",
            borderRadius: 20,
            overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.16)",
            background: "#05070e",
            boxShadow: "inset 0 0 28px rgba(124, 58, 237, 0.28)",
          }}
        >
          <video
            src={journeyLoadingVideo}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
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
                "linear-gradient(180deg, rgba(9,11,18,0.08) 0%, rgba(9,11,18,0.1) 60%, rgba(9,11,18,0.72) 100%)",
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 12,
              left: 12,
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "5px 11px",
              borderRadius: 999,
              background: "rgba(10, 14, 26, 0.78)",
              backdropFilter: "blur(8px)",
              border: "1px solid rgba(16, 185, 129, 0.55)",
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

        {/* Status text + glowing shimmer bar */}
        <div style={{ width: "100%", textAlign: "center", padding: "2px 6px 4px" }}>
          <div
            style={{
              fontSize: 16,
              fontWeight: 900,
              letterSpacing: "-0.02em",
              background: "linear-gradient(90deg, #ffffff 0%, #d8b4fe 50%, #6ee7b7 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 12.5, color: "#cbd5e1", marginTop: 4, fontWeight: 600 }}>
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
                animation: "shimmerSweep 1.35s ease-in-out infinite",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
