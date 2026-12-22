import { useState, useEffect, useCallback } from "react";
import { API_BASE_URL } from "../config";
import { formatPlaceName } from "../utils/placeFormat";

const PARTNERS = [
  { key: "uber", label: "Uber", color: "#38bdf8", accent: "rgba(56, 189, 248, 0.16)" },
  { key: "ola", label: "Ola", color: "#84cc16", accent: "rgba(132, 204, 22, 0.16)" },
  { key: "namma_yatri", label: "Namma Yatri", color: "#eab308", accent: "rgba(234, 179, 8, 0.16)" },
  { key: "rapido", label: "Rapido", color: "#f97316", accent: "rgba(249, 115, 22, 0.16)" },
];

const QUICK_CORRIDORS = [
  { label: "Hosakerehalli → E-City", src: "Hosakerehalli Petrol Bunk", dst: "Electronic City" },
  { label: "Majestic → Whitefield", src: "Kempegowda Bus Station", dst: "Whitefield" },
  { label: "Indiranagar → Silk Board", src: "Indiranagar", dst: "Central Silk Board" },
  { label: "Banashankari → Airport", src: "Banashankari TTMC", dst: "Kempegowda International Airport" },
];

export default function PartnerSimulationStudio({
  initialSource,
  initialDestination,
  passengers = 1,
  onTriggerPopupDemo,
  onBack,
  themeColors: C,
  isMobile = false,
}) {
  const [promotedPartner, setPromotedPartner] = useState("uber");
  const [source, setSource] = useState(initialSource || "Hosakerehalli Petrol Bunk");
  const [destination, setDestination] = useState(initialDestination || "Electronic City");
  const [walkGapM, setWalkGapM] = useState(650);
  const [simData, setSimData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedPin, setSelectedPin] = useState(null);
  const [livePopupPreview, setLivePopupPreview] = useState(null);

  const loadSimulation = useCallback(async (partnerKey, srcVal, dstVal, gapM) => {
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/partner/simulation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promoted_partner: partnerKey,
          source: srcVal,
          destination: dstVal,
          passengers,
          simulate_walk_gap_m: gapM,
        }),
      });
      if (resp.ok) {
        const d = await resp.json();
        setSimData(d);
        setSelectedPin(d.driver_markers?.find((m) => m.is_promoted) || null);
      }
    } catch {
      // keep existing state cleanly on network hiccup
    } finally {
      setLoading(false);
    }
  }, [passengers]);

  useEffect(() => {
    loadSimulation(promotedPartner, source, destination, walkGapM);
  }, [promotedPartner, walkGapM, loadSimulation, source, destination]);

  const activeMeta = PARTNERS.find((p) => p.key === promotedPartner) || PARTNERS[0];
  const fleet = simData?.fleet_summary || [];
  const markers = simData?.driver_markers || [];
  const triggers = simData?.conversion_triggers || [];
  const pricingCatalog = simData?.official_pricing?.providers || {};

  const fireLivePopup = (trig) => {
    const popupPayload = {
      id: trig.id,
      mode: "cab",
      action_mode: "cab",
      partner_name: `${trig.partner} Partner Funnel`,
      partner_tag: trig.badge,
      badge: trig.partner,
      headline: trig.popup_headline,
      detail: trig.popup_subtext,
      cta_label: trig.cta_label,
      color: activeMeta.color,
    };
    setLivePopupPreview(popupPayload);
    if (onTriggerPopupDemo) {
      onTriggerPopupDemo(popupPayload);
    }
  };

  return (
    <div style={{ maxWidth: 1260, margin: "0 auto", width: "100%", paddingBottom: 24 }}>
      {/* Top Executive Pitch Bar */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "wrap", gap: 12, marginBottom: 14,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button
            onClick={onBack}
            style={{
              background: C.surface, border: `1px solid ${C.border2}`, borderRadius: 10,
              padding: "7px 13px", fontSize: 12, fontWeight: 700, color: C.text,
              cursor: "pointer", fontFamily: "inherit",
            }}
          >
            ← Back
          </button>
          <div>
            <div style={{ fontSize: 18, fontWeight: 900, color: C.text, letterSpacing: "-0.02em" }}>
              Partner Mobility Simulation Studio
            </div>
            <div style={{ fontSize: 11.5, color: C.muted }}>
              Official BBMP & Karnataka Tariff Engine · Driver Supply Radar · Walk-to-Stop Conversion Funnel
            </div>
          </div>
        </div>

        {/* 4 Official Company Selector Tabs */}
        <div style={{
          display: "flex", gap: 6, background: C.surface, padding: 4, borderRadius: 12,
          border: `1px solid ${C.border2}`, flexWrap: "wrap",
        }}>
          {PARTNERS.map((p) => {
            const active = p.key === promotedPartner;
            return (
              <button
                key={p.key}
                onClick={() => setPromotedPartner(p.key)}
                style={{
                  padding: "7px 14px",
                  borderRadius: 9,
                  border: active ? `1.5px solid ${p.color}` : "1px solid transparent",
                  background: active ? p.accent : "transparent",
                  color: active ? p.color : C.muted,
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  transition: "all 0.16s ease",
                }}
              >
                {p.label} {active ? "· Promoted" : ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* Corridor + Walk-Gap Controls Bar */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "wrap", gap: 10, padding: "10px 14px", marginBottom: 14,
        borderRadius: 14, background: C.card, border: `1px solid ${C.border}`,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: C.muted }}>CORRIDOR:</span>
          {QUICK_CORRIDORS.map((c) => {
            const isSel = source === c.src && destination === c.dst;
            return (
              <button
                key={c.label}
                onClick={() => { setSource(c.src); setDestination(c.dst); }}
                style={{
                  padding: "5px 10px", borderRadius: 8, fontSize: 11, fontWeight: 700,
                  background: isSel ? `${activeMeta.color}22` : C.surface,
                  border: `1px solid ${isSel ? activeMeta.color : C.border2}`,
                  color: isSel ? activeMeta.color : C.text, cursor: "pointer", fontFamily: "inherit",
                }}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: C.muted, display: "flex", alignItems: "center", gap: 6 }}>
            <span>Walk-to-Bus-Stop Gap:</span>
            <select
              value={walkGapM}
              onChange={(e) => setWalkGapM(Number(e.target.value))}
              style={{
                background: C.surface, color: C.text, border: `1px solid ${C.border2}`,
                borderRadius: 8, padding: "4px 8px", fontSize: 11.5, fontWeight: 700, fontFamily: "inherit",
              }}
            >
              <option value={0}>Actual Origin Walk ({Math.round((simData?.walk_to_bus_km || 0.2) * 1000)}m)</option>
              <option value={450}>Demo 450m Walk (6 min)</option>
              <option value={650}>Demo 650m Walk (8 min)</option>
              <option value={950}>Demo 950m Walk (12 min)</option>
            </select>
          </label>
          {triggers[0] && (
            <button
              onClick={() => fireLivePopup(triggers[0])}
              style={{
                padding: "7px 13px", borderRadius: 9, border: "none",
                background: `linear-gradient(135deg, ${activeMeta.color}, #6366f1)`,
                color: "#0b0f19", fontSize: 11.5, fontWeight: 900, cursor: "pointer", fontFamily: "inherit",
              }}
            >
              Trigger Walk-Gap Notification Popup →
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Minimal-Scroll Pitch Dashboard */}
      <div style={{
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1.05fr) minmax(0, 1fr)",
        gap: 16,
        alignItems: "start",
      }}>
        {/* LEFT: Live Source Availability Radar + Promoted vs Competitors Fleet */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{
            background: "linear-gradient(180deg, #0b1120 0%, #111827 100%)",
            border: `1.5px solid ${activeMeta.color}55`,
            borderRadius: 18, padding: 16, color: "#f8fafc",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: activeMeta.color, letterSpacing: "0.06em" }}>
                  SIMULATED PICKUP AVAILABILITY RADAR · {activeMeta.label.toUpperCase()} PROMOTED
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 800, marginTop: 2 }}>
                  Pickup: {formatPlaceName(source, source)} ({simData?.distance_km ?? "--"} km trip)
                </div>
              </div>
              <span style={{
                fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 999,
                background: "rgba(255,255,255,0.08)", color: "#cbd5e1",
              }}>
                {loading ? "Refreshing..." : "Pitch Simulation · Interactive"}
              </span>
            </div>

            {/* Interactive SVG Concentric Radar Showing Driver Pins Around Origin */}
            <div style={{
              position: "relative", width: "100%", height: 290, borderRadius: 14,
              background: "radial-gradient(circle at center, rgba(56,189,248,0.09) 0%, #060a14 75%)",
              border: "1px solid rgba(148, 163, 184, 0.2)", overflow: "hidden",
            }}>
              {/* Grid Rings */}
              {[28, 55, 84].map((pct, i) => (
                <div
                  key={pct}
                  style={{
                    position: "absolute", left: "50%", top: "50%",
                    width: `${pct}%`, height: `${pct}%`, transform: "translate(-50%, -50%)",
                    borderRadius: "50%", border: "1px dashed rgba(148, 163, 184, 0.22)",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{
                    position: "absolute", top: -9, left: "50%", transform: "translateX(-50%)",
                    fontSize: 9, color: "#64748b", fontWeight: 700,
                  }}>
                    {i === 0 ? "250m" : i === 1 ? "500m" : "1 km"}
                  </span>
                </div>
              ))}

              {/* Origin User Pin */}
              <div style={{
                position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)",
                width: 16, height: 16, borderRadius: "50%", background: "#10b981",
                border: "3px solid #ffffff", boxShadow: "0 0 18px #10b981", zIndex: 4,
              }} title={`Rider Pickup: ${source}`} />

              {/* Fleet Driver Markers */}
              {markers.map((mk) => {
                const pColor = (PARTNERS.find((p) => p.key === mk.provider_key) || PARTNERS[0]).color;
                const isSelPin = selectedPin?.id === mk.id;
                return (
                  <button
                    key={mk.id}
                    type="button"
                    onClick={() => setSelectedPin(mk)}
                    title={`${mk.provider} ${mk.vehicle_type} · ${mk.eta_min} min (${mk.distance_km} km)`}
                    style={{
                      position: "absolute",
                      left: `${mk.offset_x_pct}%`,
                      top: `${mk.offset_y_pct}%`,
                      transform: "translate(-50%, -50%)",
                      padding: mk.is_promoted ? "3px 7px" : "2px 5px",
                      borderRadius: 999,
                      background: mk.is_promoted ? pColor : "rgba(30, 41, 59, 0.88)",
                      color: mk.is_promoted ? "#0b0f19" : "#94a3b8",
                      border: isSelPin ? "2px solid #ffffff" : `1px solid ${mk.is_promoted ? "#fff" : pColor + "55"}`,
                      fontSize: mk.is_promoted ? 10 : 8.5,
                      fontWeight: 900,
                      cursor: "pointer",
                      zIndex: mk.is_promoted ? 3 : 2,
                      boxShadow: mk.is_promoted ? `0 0 12px ${pColor}88` : "none",
                      opacity: mk.is_promoted ? 1 : 0.72,
                    }}
                  >
                    {mk.provider.split(" ")[0]} · {mk.eta_min}m
                  </button>
                );
              })}

              {/* Selected Driver Floating Pill */}
              {selectedPin && (
                <div style={{
                  position: "absolute", bottom: 8, left: 8, right: 8,
                  padding: "7px 11px", borderRadius: 10,
                  background: "rgba(15, 23, 42, 0.92)", border: "1px solid rgba(255,255,255,0.14)",
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  fontSize: 11, color: "#e2e8f0", zIndex: 5,
                }}>
                  <span>
                    <strong style={{ color: (PARTNERS.find((p) => p.key === selectedPin.provider_key) || PARTNERS[0]).color }}>
                      {selectedPin.provider}
                    </strong>{" "}
                    {selectedPin.vehicle_type} ({selectedPin.plate})
                  </span>
                  <span style={{ fontWeight: 800 }}>
                    {selectedPin.eta_min} min ETA · {selectedPin.distance_km} km
                  </span>
                </div>
              )}
            </div>

            {/* Fleet Count Advantage Summary (Promoted Partner vs Competitors) */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8, marginTop: 12 }}>
              {fleet.map((f) => (
                <div
                  key={f.provider_key}
                  onClick={() => setPromotedPartner(f.provider_key)}
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "9px 10px",
                    background: f.is_promoted ? `${f.color}20` : "rgba(255,255,255,0.04)",
                    border: f.is_promoted ? `1.5px solid ${f.color}` : "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10.5, fontWeight: 800, color: f.color }}>
                    <span>{f.provider}</span>
                    {f.is_promoted && <span style={{ fontSize: 8.5, padding: "1px 4px", borderRadius: 4, background: f.color, color: "#0b0f19" }}>TOP</span>}
                  </div>
                  <div className="tabular-nums" style={{ fontSize: 19, fontWeight: 900, color: "#ffffff", marginTop: 2 }}>
                    {f.vehicle_count} <span style={{ fontSize: 10, fontWeight: 600, color: "#94a3b8" }}>vehicles</span>
                  </div>
                  <div style={{ fontSize: 10, color: "#cbd5e1", marginTop: 1 }}>
                    ETA ~{f.nearest_eta_min}m · From ₹{f.cheapest_fare ?? "--"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT: Customer Funnel Triggers + Official Pricing Structure Table */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {/* Walk-to-Stop Conversion & Notification Triggers */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>
                Customer Promotion Triggers for {activeMeta.label}
              </div>
              <span style={{ fontSize: 10, fontWeight: 700, color: "#10b981" }}>Real-Time App Popups</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {triggers.map((t) => (
                <div key={t.id} style={{
                  borderRadius: 12, padding: "10px 12px", background: C.surface,
                  border: `1px solid ${t.trigger_type === "walk_to_bus_stop" ? activeMeta.color + "66" : C.border2}`,
                  display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10,
                }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <span style={{
                      fontSize: 9.5, fontWeight: 800, color: activeMeta.color,
                      background: `${activeMeta.color}18`, borderRadius: 5, padding: "2px 6px",
                    }}>{t.badge}</span>
                    <div style={{ fontSize: 12, fontWeight: 800, color: C.text, marginTop: 4 }}>{t.popup_headline}</div>
                    <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{t.popup_subtext}</div>
                  </div>
                  <button
                    onClick={() => fireLivePopup(t)}
                    style={{
                      flexShrink: 0, padding: "7px 11px", borderRadius: 9,
                      background: `${activeMeta.color}20`, border: `1px solid ${activeMeta.color}`,
                      color: activeMeta.color, fontSize: 11, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
                    }}
                  >
                    Preview Popup
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Official BBMP & KA Uniform Tariff Comparison Table */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 14 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text, marginBottom: 4 }}>
              Official Bengaluru Pricing Structures ({simData?.distance_km ?? "--"} km Route)
            </div>
            <div style={{ fontSize: 11, color: C.muted, marginBottom: 10 }}>
              {simData?.official_pricing?.regulations?.auto_meter}
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                <thead>
                  <tr style={{ background: C.surface, color: C.muted, textAlign: "left" }}>
                    <th style={{ padding: "7px 8px" }}>Company</th>
                    <th style={{ padding: "7px 8px" }}>Model</th>
                    <th style={{ padding: "7px 8px" }}>Bike</th>
                    <th style={{ padding: "7px 8px" }}>Auto</th>
                    <th style={{ padding: "7px 8px" }}>Cab</th>
                  </tr>
                </thead>
                <tbody>
                  {fleet.map((f) => {
                    const cat = pricingCatalog[f.provider_key] || {};
                    return (
                      <tr key={f.provider_key} style={{
                        borderTop: `1px solid ${C.border}`,
                        background: f.is_promoted ? `${f.color}12` : "transparent",
                      }}>
                        <td style={{ padding: "8px", fontWeight: 800, color: f.is_promoted ? f.color : C.text }}>
                          {f.provider}
                        </td>
                        <td style={{ padding: "8px", color: C.muted, fontSize: 10.5 }}>
                          {(cat.business_model || "").split("(")[0].trim()}
                        </td>
                        <td className="tabular-nums" style={{ padding: "8px", fontWeight: 700, color: C.text }}>
                          {f.bike_fare ? `₹${f.bike_fare}` : "—"}
                        </td>
                        <td className="tabular-nums" style={{ padding: "8px", fontWeight: 700, color: C.text }}>
                          {f.auto_fare ? `₹${f.auto_fare}` : "—"}
                        </td>
                        <td className="tabular-nums" style={{ padding: "8px", fontWeight: 700, color: C.text }}>
                          {f.cab_fare ? `₹${f.cab_fare}` : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ fontSize: 10, color: C.muted, marginTop: 8 }}>
              KA Uniform Cab Slabs: {simData?.official_pricing?.regulations?.cab_uniform_tariff}
            </div>
          </div>
        </div>
      </div>

      {/* Inline Live Customer Conversion Notification Preview Banner (fires immediately when clicking Trigger Popup!) */}
      {livePopupPreview && (
        <div style={{
          marginTop: 12, padding: "12px 16px", borderRadius: 14,
          background: "linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(56, 189, 248, 0.12))",
          border: `1.5px solid ${livePopupPreview.color || "#38bdf8"}`,
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap",
        }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 900, color: livePopupPreview.color || "#38bdf8", letterSpacing: "0.06em" }}>
              LIVE CUSTOMER POPUP TRIGGERED · {livePopupPreview.partner_tag?.toUpperCase()}
            </div>
            <div style={{ fontSize: 13, fontWeight: 800, color: C.text, marginTop: 2 }}>
              {livePopupPreview.headline}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              onClick={() => setLivePopupPreview(null)}
              style={{
                background: C.surface, border: `1px solid ${C.border2}`, borderRadius: 8,
                padding: "6px 10px", fontSize: 11, fontWeight: 700, color: C.muted, cursor: "pointer", fontFamily: "inherit",
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
