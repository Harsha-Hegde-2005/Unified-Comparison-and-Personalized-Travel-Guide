import { useMemo, useState } from "react";
import { formatPlaceName } from "../utils/placeFormat";

/* ── Animated SVG Visuals (Theme-aware, lightweight, zero external assets) ── */

function AnimatedRouteRibbonSvg({ accent = "#7c3aed", mode = "bmtc" }) {
  const secondary = mode === "bmtc" ? "#10b981" : mode === "metro" ? "#ec4899" : "#38bdf8";
  return (
    <svg width="100%" height="34" viewBox="0 0 360 34" preserveAspectRatio="none" style={{ display: "block" }}>
      <defs>
        <linearGradient id="utrsRouteGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={accent} />
          <stop offset="50%" stopColor="#ec4899" />
          <stop offset="100%" stopColor={secondary} />
        </linearGradient>
        <filter id="utrsSoftGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* Background rail */}
      <line x1="18" y1="17" x2="342" y2="17" stroke="rgba(148,163,184,0.22)" strokeWidth="4" strokeLinecap="round" />
      {/* Animated glowing flowing path */}
      <line
        x1="18"
        y1="17"
        x2="342"
        y2="17"
        stroke="url(#utrsRouteGrad)"
        strokeWidth="3.5"
        strokeDasharray="8 6"
        strokeLinecap="round"
        filter="url(#utrsSoftGlow)"
        style={{ animation: "routeDashFlow 1.2s linear infinite" }}
      />
      {/* Origin orb */}
      <circle cx="18" cy="17" r="7" fill="#10b981" stroke="#ffffff" strokeWidth="2.5" />
      {/* Gliding midpoint pulse */}
      <circle cx="180" cy="17" r="5" fill={accent} stroke="#ffffff" strokeWidth="2">
        <animate attributeName="cx" values="36;324;36" dur="5.2s" repeatCount="indefinite" />
      </circle>
      {/* Destination orb */}
      <circle cx="342" cy="17" r="7" fill="#ef4444" stroke="#ffffff" strokeWidth="2.5" />
    </svg>
  );
}

function AnimatedBusRadarSvg({ color = "#10b981", active = true }) {
  return (
    <div style={{ position: "relative", width: 48, height: 48, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      {active && (
        <>
          <span
            className="journey-radar-ring"
            style={{
              position: "absolute",
              inset: 4,
              borderRadius: "50%",
              border: `2px solid ${color}`,
            }}
          />
          <span
            className="journey-radar-ring-delayed"
            style={{
              position: "absolute",
              inset: 4,
              borderRadius: "50%",
              border: `2px solid ${color}`,
            }}
          />
        </>
      )}
      <div
        className={active ? "journey-bus-glide" : ""}
        style={{
          width: 34,
          height: 34,
          borderRadius: "50%",
          background: `linear-gradient(135deg, ${color}, #0284c7)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: `0 0 16px ${color}66`,
          border: "2px solid #ffffff",
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="13" rx="3" />
          <line x1="4" y1="11" x2="20" y2="11" />
          <circle cx="8" cy="19" r="1.5" fill="#ffffff" />
          <circle cx="16" cy="19" r="1.5" fill="#ffffff" />
          <line x1="9" y1="7.5" x2="15" y2="7.5" />
        </svg>
      </div>
    </div>
  );
}

function AnimatedWalkPathSvg({ color = "#06b6d4" }) {
  return (
    <div
      className="journey-step-bob"
      style={{
        width: 44,
        height: 44,
        borderRadius: 14,
        background: `linear-gradient(135deg, ${color}, #7c3aed)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: `0 0 18px ${color}55`,
        border: "1.5px solid rgba(255,255,255,0.45)",
        flexShrink: 0,
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="13" cy="4.5" r="2" fill="#ffffff" />
        <path d="M10.5 9.5L13 8l3 2.5 2.5 1" />
        <path d="M12.5 8.5l-1.5 6 3.5 2.5 1.5 4" />
        <path d="M10 14.5L7.5 19.5" />
      </svg>
    </div>
  );
}

function CircularGaugeSvg({ value = 0, max = 100, label = "", unit = "", color = "#7c3aed", size = 86 }) {
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const r = 34;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);
  return (
    <div style={{ position: "relative", width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto" }}>
      <svg width={size} height={size} viewBox="0 0 84 84" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="42" cy="42" r={r} fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="7" />
        <circle
          cx="42"
          cy="42"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1)",
            filter: `drop-shadow(0 0 6px ${color})`,
          }}
        />
      </svg>
      <div style={{ position: "absolute", textAlign: "center" }}>
        <div style={{ fontSize: 17, fontWeight: 900, lineHeight: 1.05 }}>{value}</div>
        {unit && <div style={{ fontSize: 9.5, fontWeight: 700, opacity: 0.72 }}>{unit}</div>}
      </div>
      {label && (
        <div style={{ position: "absolute", bottom: -16, fontSize: 9.5, fontWeight: 800, letterSpacing: "0.05em", opacity: 0.75, whiteSpace: "nowrap" }}>
          {label}
        </div>
      )}
    </div>
  );
}

function compassWord(deg) {
  if (typeof deg !== "number") return "";
  const dirs = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"];
  return dirs[Math.round(((deg % 360) / 45)) % 8];
}

function maneuverGlyph(m) {
  const s = String(m || "").toLowerCase();
  if (s.includes("uturn")) return "↶";
  if (s.includes("sharp-left") || s.includes("turn-left")) return "↰";
  if (s.includes("slight-left") || s.includes("keep-left")) return "↖";
  if (s.includes("sharp-right") || s.includes("turn-right")) return "↱";
  if (s.includes("slight-right") || s.includes("keep-right")) return "↗";
  if (s.includes("roundabout") || s.includes("rotary")) return "⟳";
  if (s.includes("merge") || s.includes("fork")) return "⑂";
  return "↑";
}

/**
 * Systematic Glowing Travel Hub separating:
 * 1) Travel Guide & Info
 * 2) Live Navigation HUD (with instant cached turn-by-turn maneuvers & GPS lock)
 * 3) Live BMTC Bus Tracking Radar
 * 4) Walking Directions (with turn-by-turn pedestrian steps)
 */
export default function PremiumJourneyHub({
  activeTab,
  setActiveTab,
  selectedMode,
  selectedData,
  src,
  dst,
  liveBusData,
  isNavigating,
  activeSegmentIndex,
  setActiveSegmentIndex,
  activeStepIndex,
  setActiveStepIndex,
  turnStepsBySeg = {},
  activeTurnIdx = 0,
  setActiveTurnIdx = () => {},
  distToNextTurnM = null,
  gpsAccuracy = null,
  onStartNavigation,
  onStopNavigation,
  onOpenRideMode,
  onQuickSwitchBus,
  setMapView,
  gpsSpeed = 0,
  gpsHeading = 0,
  themeColors: C,
  modeColors: MC,
  renderTravelGuide,
  isMobile = false,
}) {
  const [showPassedList, setShowPassedList] = useState(false);

  const modeMeta = MC?.[selectedMode] || { label: "Transit", color: C.accent, short: "ROUTE" };
  const modeColor = modeMeta.color || C.accent;
  const guide = useMemo(() => selectedData?.guide || [], [selectedData]);
  const segments = useMemo(() => selectedData?.segments || [], [selectedData]);

  // Extract Live Bus tracking cleanly
  const liveTracking = liveBusData || selectedData?.live_tracking || null;
  const liveBuses = useMemo(() => liveTracking?.live_buses || [], [liveTracking]);
  const approachingBuses = useMemo(
    () => liveBuses.filter((b) => b.direction_status === "approaching" || b.direction_status === "en_route"),
    [liveBuses]
  );
  const passedBuses = useMemo(
    () => liveBuses.filter((b) => b.direction_status === "passed_boarding"),
    [liveBuses]
  );
  const nearestRec = liveTracking?.nearest_approaching_bus;
  const hasLiveApproaching = nearestRec && nearestRec.direction_status === "approaching";

  // Extract dedicated Walking Legs cleanly from segments + guide
  const walkLegs = useMemo(() => {
    const out = [];
    segments.forEach((seg, segIdx) => {
      const isWalkSeg = seg.type === "walk" || String(seg.route || "").toLowerCase().includes("walk");
      if (!isWalkSeg) return;
      const distKm = Number(seg.distance || 0);
      const durMin = Number(seg.duration || 0);
      if (distKm <= 0 && durMin <= 0 && seg.from === seg.to) return;
      const guideMatch = guide.find(
        (g) => g.icon === "walk" && ((seg.to && String(g.text || "").toLowerCase().includes(String(seg.to).toLowerCase())) || g.nav_url)
      );
      const navUrl =
        guideMatch?.nav_url ||
        (seg.from && seg.to
          ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(seg.from + ", Bengaluru")}&destination=${encodeURIComponent(seg.to + ", Bengaluru")}&travelmode=walking`
          : null);
      out.push({
        segIdx,
        from: formatPlaceName(seg.from || src, "Current Origin"),
        to: formatPlaceName(seg.to || dst, "Destination"),
        distanceKm: distKm,
        durationMin: durMin || Math.max(1, Math.round(distKm * 12.5)),
        navUrl,
        phase: segIdx === 0 ? "First-Mile Walk to Stop" : "Last-Mile Walk to Destination",
      });
    });
    return out;
  }, [segments, guide, src, dst]);

  const totalWalkKm = useMemo(
    () => walkLegs.reduce((sum, w) => sum + (Number(w.distanceKm) || 0), 0),
    [walkLegs]
  );
  const totalWalkMins = useMemo(
    () => walkLegs.reduce((sum, w) => sum + (Number(w.durationMin) || 0), 0),
    [walkLegs]
  );

  const tabs = [
    {
      id: "guide",
      label: "Travel Guide",
      shortLabel: "Guide",
      emoji: "🧭",
      color: modeColor,
      badge: guide.length > 0 ? `${guide.length}` : null,
    },
    {
      id: "live_nav",
      label: "Live Navigation",
      shortLabel: "Live Nav",
      emoji: "🛰️",
      color: "#8b5cf6",
      badge: isNavigating ? "LIVE" : null,
      pulse: isNavigating,
    },
    {
      id: "bus_tracking",
      label: "Bus Tracking",
      shortLabel: "Bus Live",
      emoji: "🚌",
      color: "#10b981",
      badge: approachingBuses.length > 0 ? `${approachingBuses.length}` : null,
      pulse: approachingBuses.length > 0,
    },
    {
      id: "walking",
      label: "Walking",
      shortLabel: "Walk",
      emoji: "🚶",
      color: "#06b6d4",
      badge: walkLegs.length > 0 ? `${walkLegs.length}` : "0",
    },
  ];

  const currentStepIdx = Math.min(activeStepIndex || 0, Math.max(0, guide.length - 1));
  const currentStepObj = guide[currentStepIdx] || null;
  const nextStepObj = guide[currentStepIdx + 1] || null;
  const progressPct = guide.length > 0 ? Math.round(((isNavigating ? currentStepIdx + 1 : 0) / guide.length) * 100) : 0;

  // Instant zero-latency turn-by-turn maneuvers for active segment (from cached DirectionsService)
  const navSegIdx = activeSegmentIndex != null && typeof activeSegmentIndex === "number" ? activeSegmentIndex : Math.min(currentStepIdx, Math.max(0, segments.length - 1));
  const activeTurnSteps = useMemo(() => turnStepsBySeg?.[navSegIdx] || [], [turnStepsBySeg, navSegIdx]);
  const safeTurnIdx = Math.min(activeTurnIdx || 0, Math.max(0, activeTurnSteps.length - 1));
  const currentTurn = activeTurnSteps[safeTurnIdx] || null;
  const nextTurn = activeTurnSteps[safeTurnIdx + 1] || null;
  const liveTotalTime = (selectedMode === "bmtc" && selectedData?.live_total_time) ? selectedData.live_total_time : (selectedData?.time ?? 0);
  const liveArrivalClock = (selectedMode === "bmtc" && selectedData?.live_arrival_clock) ? selectedData.live_arrival_clock : (selectedData?.arrival || "--");

  return (
    <div
      className="journey-glow-card"
      style={{
        flex: isMobile ? "none" : "1 1 54%",
        height: isMobile ? "auto" : "calc(54% - 14px)",
        maxHeight: isMobile ? "none" : "none",
        minHeight: isMobile ? 280 : 0,
        background: C.card,
        border: `1.5px solid ${modeColor}40`,
        borderRadius: 18,
        padding: isMobile ? "12px" : "14px 16px",
        display: "flex",
        flexDirection: "column",
        boxShadow: `0 8px 30px ${modeColor}14, 0 2px 10px rgba(0,0,0,0.04)`,
        overflow: "hidden",
      }}
    >
      {/* Clean Systematic 4-Module Switcher Bar */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 6,
          padding: 4,
          borderRadius: 14,
          background: C.surface,
          border: `1px solid ${C.border2}`,
          marginBottom: 12,
          flexShrink: 0,
        }}
      >
        {tabs.map((t) => {
          const isAct = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                border: isAct ? `1px solid ${t.color}66` : "1px solid transparent",
                borderRadius: 10,
                padding: isMobile ? "7px 4px" : "8px 6px",
                cursor: "pointer",
                fontFamily: "inherit",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 5,
                background: isAct ? `linear-gradient(135deg, ${t.color}, ${t.color}cc)` : "transparent",
                color: isAct ? "#ffffff" : C.muted,
                fontSize: isMobile ? 10.5 : 11.5,
                fontWeight: isAct ? 800 : 700,
                boxShadow: isAct ? `0 4px 14px ${t.color}44` : "none",
                transition: "all 0.2s ease",
                minWidth: 0,
              }}
            >
              <span>{t.emoji}</span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {isMobile ? t.shortLabel : t.label}
              </span>
              {t.badge && (
                <span
                  style={{
                    fontSize: 9,
                    fontWeight: 900,
                    padding: "1px 5px",
                    borderRadius: 999,
                    background: isAct ? "rgba(255,255,255,0.22)" : `${t.color}22`,
                    color: isAct ? "#ffffff" : t.color,
                    animation: t.pulse ? "livePulse 1.6s infinite" : "none",
                    flexShrink: 0,
                  }}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Panel Body */}
      <div style={{ flex: 1, overflowY: "auto", paddingRight: 4, minHeight: 0 }}>
        {/* ── TAB 1: SEPARATED TRAVEL GUIDE & INFO ───────────────────────── */}
        {activeTab === "guide" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* Glowing Travel Summary Hero */}
            <div
              className="journey-aurora-banner"
              style={{
                borderRadius: 14,
                padding: "12px 14px",
                background: `linear-gradient(135deg, ${modeColor}18, rgba(124,58,237,0.12), rgba(16,185,129,0.08))`,
                border: `1px solid ${modeColor}35`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 800, color: modeColor, letterSpacing: "0.06em" }}>
                    {modeMeta.label?.toUpperCase()} JOURNEY BRIEF
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 900, color: C.text, marginTop: 2 }}>
                    {formatPlaceName(src, "Current Origin")} → {formatPlaceName(dst, "Destination")}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: "#10b981", background: "rgba(16,185,129,0.14)", padding: "3px 9px", borderRadius: 999 }}>
                    ₹{selectedData?.cost ?? 0}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: modeColor, background: `${modeColor}18`, padding: "3px 9px", borderRadius: 999 }}>
                    ⏱️ {liveTotalTime} min
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, background: C.surface, padding: "3px 9px", borderRadius: 999, border: `1px solid ${C.border}` }}>
                    {selectedData?.distance ?? 0} km
                  </span>
                </div>
              </div>

              <div style={{ marginTop: 8 }}>
                <AnimatedRouteRibbonSvg accent={modeColor} mode={selectedMode} />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: C.muted, marginTop: 4, flexWrap: "wrap", gap: 6 }}>
                <span>
                  Depart <strong style={{ color: C.text }}>{selectedData?.departure || "Now"}</strong> · Arrive{" "}
                  <strong style={{ color: selectedData?.live_arrival_clock ? "#10b981" : C.text }}>{liveArrivalClock}</strong>
                  {selectedData?.live_arrival_clock && <span style={{ fontSize: 9.5, color: "#10b981", fontWeight: 800 }}> · LIVE SYNC</span>}
                </span>
                <div style={{ display: "flex", gap: 6 }}>
                  {walkLegs.length > 0 && (
                    <button
                      onClick={() => setActiveTab("walking")}
                      style={{
                        background: "rgba(6, 182, 212, 0.14)",
                        color: "#06b6d4",
                        border: "1px solid rgba(6, 182, 212, 0.35)",
                        borderRadius: 7,
                        padding: "3px 8px",
                        fontSize: 10.5,
                        fontWeight: 800,
                        cursor: "pointer",
                        fontFamily: "inherit",
                      }}
                    >
                      🚶 {walkLegs.length} Walk Leg{walkLegs.length > 1 ? "s" : ""} →
                    </button>
                  )}
                  {selectedMode === "bmtc" && (
                    <button
                      onClick={() => setActiveTab("bus_tracking")}
                      style={{
                        background: "rgba(16, 185, 129, 0.14)",
                        color: "#10b981",
                        border: "1px solid rgba(16, 185, 129, 0.35)",
                        borderRadius: 7,
                        padding: "3px 8px",
                        fontSize: 10.5,
                        fontWeight: 800,
                        cursor: "pointer",
                        fontFamily: "inherit",
                      }}
                    >
                      🚌 Live Bus Status →
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Step-by-Step Guide Timeline */}
            {guide.length > 0 ? (
              renderTravelGuide()
            ) : (
              <div style={{ textAlign: "center", padding: 24, color: C.muted, fontSize: 12 }}>
                Select a transport option to view its step-by-step travel guide.
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: SEPARATED LIVE NAVIGATION HUD ───────────────────────── */}
        {activeTab === "live_nav" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                borderRadius: 16,
                padding: "14px 16px",
                background: isNavigating
                  ? "linear-gradient(135deg, rgba(124, 58, 237, 0.18), rgba(16, 185, 129, 0.12))"
                  : C.surface,
                border: `1.5px solid ${isNavigating ? "rgba(139, 92, 246, 0.55)" : C.border2}`,
                animation: isNavigating ? "glowPulseViolet 3s ease-in-out infinite" : "none",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      background: isNavigating ? "#10b981" : "#94a3b8",
                      animation: isNavigating ? "livePulse 1.4s infinite" : "none",
                    }}
                  />
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.06em", color: isNavigating ? "#10b981" : C.muted }}>
                      {isNavigating ? "LIVE GPS COPILOT ACTIVE" : "TURN-BY-TURN LIVE NAVIGATION"}
                    </div>
                    <div style={{ fontSize: 12, color: C.text, fontWeight: 700, marginTop: 1 }}>
                      {isNavigating
                        ? `Heading ${compassWord(gpsHeading) || "Forward"}${gpsAccuracy != null ? ` · ±${Math.round(gpsAccuracy)}m GPS Lock` : ""} · ${modeMeta.label}`
                        : "Instant zero-latency turn-by-turn GPS navigation & speed telemetry"}
                    </div>
                  </div>
                </div>

                {isNavigating ? (
                  <button
                    onClick={onStopNavigation}
                    style={{
                      background: "#ef4444",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: 10,
                      padding: "8px 14px",
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: "pointer",
                      fontFamily: "inherit",
                      boxShadow: "0 4px 14px rgba(239, 68, 68, 0.35)",
                    }}
                  >
                    ■ Stop Live Nav
                  </button>
                ) : (
                  <button
                    onClick={onStartNavigation}
                    style={{
                      background: "linear-gradient(135deg, #7c3aed, #ec4899)",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: 10,
                      padding: "8px 16px",
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: "pointer",
                      fontFamily: "inherit",
                      boxShadow: "0 4px 16px rgba(124, 58, 237, 0.4)",
                    }}
                  >
                    ▶ Start Live Navigation
                  </button>
                )}
              </div>

              {/* Animated Dual Gauges */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, marginTop: 14, paddingBottom: 14 }}>
                <div style={{ background: C.card, borderRadius: 14, padding: "12px 10px 22px", border: `1px solid ${C.border}` }}>
                  <CircularGaugeSvg value={gpsSpeed || 0} max={60} unit="km/h" label="LIVE SPEED" color="#8b5cf6" />
                </div>
                <div style={{ background: C.card, borderRadius: 14, padding: "12px 10px 22px", border: `1px solid ${C.border}` }}>
                  <CircularGaugeSvg value={progressPct} max={100} unit="%" label="ROUTE PROGRESS" color="#10b981" />
                </div>
              </div>
            </div>

            {/* Zero-Latency Turn-by-Turn Maneuver Feed */}
            {currentTurn && (
              <div
                style={{
                  borderRadius: 14,
                  padding: "12px 14px",
                  background: "linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(14, 165, 233, 0.08))",
                  border: "1.5px solid rgba(16, 185, 129, 0.45)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: "#10b981",
                        color: "#ffffff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 18,
                        fontWeight: 900,
                        flexShrink: 0,
                        boxShadow: "0 0 12px rgba(16, 185, 129, 0.5)",
                      }}
                    >
                      {maneuverGlyph(currentTurn.maneuver)}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 10, fontWeight: 900, color: "#10b981", letterSpacing: "0.06em" }}>
                        TURN {safeTurnIdx + 1} OF {activeTurnSteps.length}
                        {distToNextTurnM != null ? ` · IN ${distToNextTurnM < 1000 ? `${distToNextTurnM} m` : `${(distToNextTurnM / 1000).toFixed(1)} km`}` : (currentTurn.distance ? ` · ${currentTurn.distance}` : "")}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: C.text, marginTop: 2 }}>
                        {currentTurn.instruction}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                    <button
                      disabled={safeTurnIdx <= 0}
                      onClick={() => setActiveTurnIdx(Math.max(0, safeTurnIdx - 1))}
                      style={{
                        background: C.card,
                        border: `1px solid ${C.border2}`,
                        borderRadius: 7,
                        padding: "4px 8px",
                        fontSize: 11,
                        fontWeight: 800,
                        color: safeTurnIdx <= 0 ? C.muted : C.text,
                        cursor: safeTurnIdx <= 0 ? "not-allowed" : "pointer",
                      }}
                    >
                      ‹
                    </button>
                    <button
                      disabled={safeTurnIdx >= activeTurnSteps.length - 1}
                      onClick={() => setActiveTurnIdx(Math.min(activeTurnSteps.length - 1, safeTurnIdx + 1))}
                      style={{
                        background: "#10b981",
                        border: "none",
                        borderRadius: 7,
                        padding: "4px 8px",
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#ffffff",
                        cursor: safeTurnIdx >= activeTurnSteps.length - 1 ? "not-allowed" : "pointer",
                        opacity: safeTurnIdx >= activeTurnSteps.length - 1 ? 0.45 : 1,
                      }}
                    >
                      ›
                    </button>
                  </div>
                </div>
                {nextTurn && (
                  <div style={{ marginTop: 7, paddingTop: 7, borderTop: `1px dashed ${C.border2}`, fontSize: 11, color: C.muted }}>
                    Then {maneuverGlyph(nextTurn.maneuver)} <strong style={{ color: C.text }}>{nextTurn.instruction}</strong> ({nextTurn.distance})
                  </div>
                )}
              </div>
            )}

            {/* Active Step Spotlight & Interactive Controls */}
            {currentStepObj && (
              <div
                style={{
                  borderRadius: 14,
                  padding: "12px 14px",
                  background: C.surface,
                  border: `1.5px solid ${modeColor}44`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 800, color: modeColor, letterSpacing: "0.06em" }}>
                    CURRENT INSTRUCTION · STEP {currentStepIdx + 1} OF {guide.length}
                  </span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      disabled={currentStepIdx <= 0}
                      onClick={() => {
                        const prev = Math.max(0, currentStepIdx - 1);
                        setActiveStepIndex(prev);
                        setActiveSegmentIndex(Math.min(prev, Math.max(0, segments.length - 1)));
                        setMapView("gmap");
                      }}
                      style={{
                        background: C.card,
                        border: `1px solid ${C.border2}`,
                        borderRadius: 7,
                        padding: "3px 9px",
                        fontSize: 11,
                        fontWeight: 700,
                        color: currentStepIdx <= 0 ? C.muted : C.text,
                        cursor: currentStepIdx <= 0 ? "not-allowed" : "pointer",
                      }}
                    >
                      ← Prev
                    </button>
                    <button
                      disabled={currentStepIdx >= guide.length - 1}
                      onClick={() => {
                        const nxt = Math.min(guide.length - 1, currentStepIdx + 1);
                        setActiveStepIndex(nxt);
                        setActiveSegmentIndex(Math.min(nxt, Math.max(0, segments.length - 1)));
                        setMapView("gmap");
                      }}
                      style={{
                        background: modeColor,
                        border: "none",
                        borderRadius: 7,
                        padding: "3px 10px",
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#ffffff",
                        cursor: currentStepIdx >= guide.length - 1 ? "not-allowed" : "pointer",
                        opacity: currentStepIdx >= guide.length - 1 ? 0.5 : 1,
                      }}
                    >
                      Next →
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{currentStepObj.text}</div>
                {(currentStepObj.duration || currentStepObj.detail) && (
                  <div style={{ fontSize: 11.5, color: C.muted, marginTop: 4 }}>
                    {currentStepObj.duration} {currentStepObj.detail ? `· ${currentStepObj.detail}` : ""}
                  </div>
                )}
                {nextStepObj && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: `1px dashed ${C.border2}`, fontSize: 11, color: C.muted }}>
                    Up Next: <strong style={{ color: C.text }}>{nextStepObj.text}</strong>
                  </div>
                )}
              </div>
            )}

            {/* Quick Mode Launcher (Ride Mode / Full HUD) */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                onClick={() => {
                  const isMetro = selectedMode === "metro";
                  const busNo = selectedData?.all_direct?.[0] || segments?.[0]?.route || "500C";
                  const line = isMetro ? selectedData?.line || segments?.find((s) => s.type === "metro")?.route || "Purple Line" : undefined;
                  onOpenRideMode?.({ type: isMetro ? "METRO" : "BUS", busNumber: busNo, line });
                }}
                style={{
                  flex: 1,
                  background: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)",
                  border: "none",
                  borderRadius: 10,
                  padding: "9px 14px",
                  color: "#ffffff",
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  boxShadow: "0 4px 14px rgba(124, 58, 237, 0.3)",
                }}
              >
                🚀 Launch Full Ride Mode Copilot
              </button>
            </div>
          </div>
        )}

        {/* ── TAB 3: SEPARATED LIVE BUS TRACKING RADAR ───────────────────── */}
        {activeTab === "bus_tracking" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* Radar Hero Card */}
            <div
              style={{
                borderRadius: 16,
                padding: "14px 16px",
                background: hasLiveApproaching
                  ? "linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(6, 182, 212, 0.08))"
                  : C.surface,
                border: `1.5px solid ${hasLiveApproaching ? "rgba(16, 185, 129, 0.5)" : C.border2}`,
                animation: hasLiveApproaching ? "glowPulseEmerald 2.8s ease-in-out infinite" : "none",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <AnimatedBusRadarSvg color={hasLiveApproaching ? "#10b981" : "#f59e0b"} active={approachingBuses.length > 0} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 10, fontWeight: 900, letterSpacing: "0.06em", color: hasLiveApproaching ? "#10b981" : "#f59e0b" }}>
                      {hasLiveApproaching ? "LIVE GTFS-RT FLEET RADAR · NEAREST BUS" : "BMTC LIVE RADAR"}
                    </span>
                    {liveTracking?.feed_age_sec != null && (
                      <span style={{ fontSize: 10, color: C.muted, fontWeight: 700 }}>
                        Synced {liveTracking.feed_age_sec}s ago
                      </span>
                    )}
                  </div>

                  {hasLiveApproaching ? (
                    <>
                      <div style={{ fontSize: 15, fontWeight: 900, color: C.text, marginTop: 3 }}>
                        Bus {nearestRec.matched_plan_route || nearestRec.route_short_name} ·{" "}
                        <span style={{ color: "#10b981" }}>
                          {nearestRec.eta_minutes <= 1 ? "Arriving now" : `${nearestRec.eta_minutes} min away`}
                        </span>
                        {nearestRec.eta_arrival_time && (
                          <span style={{ fontSize: 11.5, color: "#34d399", fontWeight: 800 }}> (at {nearestRec.eta_arrival_time})</span>
                        )}
                      </div>
                      <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2 }}>
                        <strong style={{ color: C.text }}>{nearestRec.vehicle_label}</strong>
                        {nearestRec.stops_away != null ? ` · ${nearestRec.stops_away} stops away` : ""}
                        {nearestRec.current_stop_name ? ` · Near ${nearestRec.current_stop_name}` : ""}
                        {nearestRec.speed_kmh ? ` · ${nearestRec.speed_kmh} km/h` : ""}
                        {nearestRec.eta_confidence ? ` · ${nearestRec.eta_confidence}` : ""}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: C.text, marginTop: 4 }}>
                      {selectedMode !== "bmtc"
                        ? "Live bus radar activates when a BMTC route is selected."
                        : "No approaching GPS bus in front of your stop right now — monitoring every 15s."}
                    </div>
                  )}
                </div>
              </div>

              {/* Animated Visual Bus-to-Stop Corridor Bar */}
              {hasLiveApproaching && (
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px dashed ${C.border2}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, fontWeight: 700, color: C.muted, marginBottom: 4 }}>
                    <span>🚌 {nearestRec.current_stop_name || "Live Bus GPS"}</span>
                    <span>🟢 {segments.find((s) => s.type === "bmtc")?.from || src}</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 999, background: "rgba(16,185,129,0.16)", position: "relative", overflow: "hidden" }}>
                    <div
                      style={{
                        height: "100%",
                        width: `${Math.max(25, Math.min(92, 100 - (nearestRec.eta_minutes || 10) * 4))}%`,
                        borderRadius: 999,
                        background: "linear-gradient(90deg, #10b981, #34d399)",
                        boxShadow: "0 0 10px rgba(16,185,129,0.7)",
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Approaching Fleet List */}
            {approachingBuses.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: C.muted, letterSpacing: "0.06em" }}>
                  APPROACHING IN YOUR DIRECTION ({approachingBuses.length})
                </div>
                {approachingBuses.map((bus, bi) => {
                  const rName = bus.matched_plan_route || bus.route_short_name || selectedData?.route;
                  const isRec = bi === 0 && bus.direction_status === "approaching";
                  return (
                    <div
                      key={`${bus.vehicle_id || bi}`}
                      style={{
                        borderRadius: 12,
                        padding: "10px 12px",
                        background: C.surface,
                        border: `1.5px solid ${isRec ? "rgba(16,185,129,0.45)" : C.border}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <span
                            style={{
                              background: isRec ? "#059669" : "#ea580c",
                              color: "#ffffff",
                              borderRadius: 6,
                              padding: "2px 8px",
                              fontSize: 11,
                              fontWeight: 800,
                            }}
                          >
                            {isRec ? "★ " : ""}{rName}
                          </span>
                          <span style={{ fontSize: 11, fontWeight: 700, color: C.text }}>{bus.vehicle_label}</span>
                          {bus.headsign && (
                            <span style={{ fontSize: 10.5, color: C.muted }}>→ {bus.headsign}</span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>
                          {bus.current_stop_name ? `Near ${bus.current_stop_name}` : "En route"}
                          {bus.stops_away != null ? ` · ${bus.stops_away} stops away` : ""}
                          {bus.speed_kmh ? ` · ${bus.speed_kmh} km/h` : ""}
                        </div>
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 900, color: isRec ? "#10b981" : "#f97316" }}>
                          {bus.eta_minutes != null ? `${bus.eta_minutes}m` : "Live"}
                        </div>
                        {onQuickSwitchBus && rName !== selectedData?.route && (
                          <button
                            onClick={() => onQuickSwitchBus(rName)}
                            style={{
                              marginTop: 3,
                              background: "#10b981",
                              color: "#fff",
                              border: "none",
                              borderRadius: 6,
                              padding: "2px 7px",
                              fontSize: 9.5,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            Board ✓
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Collapsible Passed Buses */}
            {passedBuses.length > 0 && (
              <div>
                <button
                  onClick={() => setShowPassedList((v) => !v)}
                  style={{
                    background: "none",
                    border: `1px solid ${C.border2}`,
                    borderRadius: 8,
                    padding: "5px 10px",
                    fontSize: 11,
                    fontWeight: 700,
                    color: C.muted,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  {showPassedList ? `▾ Hide Passed Buses (${passedBuses.length})` : `▸ Show Already Passed Boarding Stop (${passedBuses.length})`}
                </button>
                {showPassedList && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                    {passedBuses.slice(0, 5).map((bus, pi) => (
                      <div
                        key={`passed-${pi}`}
                        style={{
                          borderRadius: 10,
                          padding: "8px 10px",
                          background: C.surface,
                          border: `1px solid ${C.border}`,
                          fontSize: 11,
                          color: C.muted,
                          display: "flex",
                          justifyContent: "space-between",
                        }}
                      >
                        <span>
                          <strong>{bus.route_short_name}</strong> ({bus.vehicle_label}) · Passed stop
                        </span>
                        <span>{bus.current_stop_name || "Downstream"}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 4: SEPARATED WALKING DIRECTIONS ────────────────────────── */}
        {activeTab === "walking" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* Walking Summary Hero */}
            <div
              style={{
                borderRadius: 16,
                padding: "14px 16px",
                background: "linear-gradient(135deg, rgba(6, 182, 212, 0.16), rgba(124, 58, 237, 0.1))",
                border: "1.5px solid rgba(6, 182, 212, 0.45)",
                display: "flex",
                alignItems: "center",
                gap: 14,
              }}
            >
              <AnimatedWalkPathSvg color="#06b6d4" />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, fontWeight: 900, color: "#06b6d4", letterSpacing: "0.06em" }}>
                  DEDICATED WALKING DIRECTIONS
                </div>
                <div style={{ fontSize: 14.5, fontWeight: 900, color: C.text, marginTop: 2 }}>
                  {walkLegs.length > 0
                    ? `${walkLegs.length} Pedestrian Segment${walkLegs.length > 1 ? "s" : ""} · ${totalWalkMins} min total`
                    : "Zero Walking Required"}
                </div>
                <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2 }}>
                  {walkLegs.length > 0
                    ? `${totalWalkKm.toFixed(2)} km total walk · ~${Math.max(5, Math.round(totalWalkKm * 55))} kcal burned`
                    : "Your selected route connects directly at your chosen stops."}
                </div>
              </div>
            </div>

            {/* Individual First-Mile & Last-Mile Walk Cards */}
            {walkLegs.map((w, wi) => {
              const isHighlighted = activeSegmentIndex === w.segIdx;
              const meters = Math.round(w.distanceKm * 1000);
              return (
                <div
                  key={`walk-${wi}`}
                  style={{
                    borderRadius: 14,
                    padding: "13px 14px",
                    background: isHighlighted ? "rgba(6, 182, 212, 0.12)" : C.surface,
                    border: `1.5px solid ${isHighlighted ? "#06b6d4" : C.border2}`,
                    transition: "all 0.2s",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: 10, fontWeight: 800, color: "#06b6d4", letterSpacing: "0.05em" }}>
                      {w.phase.toUpperCase()}
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 800, color: C.text, background: C.card, padding: "2px 8px", borderRadius: 999, border: `1px solid ${C.border}` }}>
                      {meters < 1000 ? `${meters} m` : `${w.distanceKm.toFixed(2)} km`} · {w.durationMin} min
                    </span>
                  </div>

                  <div style={{ fontSize: 13, fontWeight: 800, color: C.text }}>
                    🚶 {w.from} → {w.to}
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>
                    Follow the dashed pedestrian path on the map to reach {w.to}.
                  </div>

                  {Array.isArray(turnStepsBySeg?.[w.segIdx]) && turnStepsBySeg[w.segIdx].length > 0 && (
                    <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 10, background: C.card, border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 5 }}>
                      <div style={{ fontSize: 9.5, fontWeight: 800, color: "#06b6d4", letterSpacing: "0.05em" }}>
                        TURN-BY-TURN WALK STEPS ({turnStepsBySeg[w.segIdx].length})
                      </div>
                      {turnStepsBySeg[w.segIdx].slice(0, 6).map((st, si) => (
                        <div key={si} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11, color: C.text }}>
                          <span>
                            <strong style={{ color: "#06b6d4", marginRight: 5 }}>{maneuverGlyph(st.maneuver)}</strong>
                            {st.instruction}
                          </span>
                          <span style={{ color: C.muted, fontWeight: 700, flexShrink: 0 }}>{st.distance}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    <button
                      onClick={() => {
                        setActiveSegmentIndex(isHighlighted ? null : w.segIdx);
                        setMapView("gmap");
                      }}
                      style={{
                        background: isHighlighted ? "#06b6d4" : "rgba(6, 182, 212, 0.14)",
                        color: isHighlighted ? "#ffffff" : "#06b6d4",
                        border: "1px solid rgba(6, 182, 212, 0.45)",
                        borderRadius: 8,
                        padding: "6px 11px",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                        fontFamily: "inherit",
                      }}
                    >
                      {isHighlighted ? "✓ Highlighted on Map" : "🗺️ Preview Walk Path on Map"}
                    </button>

                    {w.navUrl && (
                      <a
                        href={w.navUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          background: C.card,
                          color: C.text,
                          border: `1px solid ${C.border2}`,
                          borderRadius: 8,
                          padding: "6px 11px",
                          fontSize: 11,
                          fontWeight: 700,
                          textDecoration: "none",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        🧭 Open Maps Walk ↗
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
