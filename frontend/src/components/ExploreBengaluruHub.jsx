import { useEffect, useState } from "react";

const EXPLORE_CATEGORIES = [
  { id: "for_you", label: "For You Today", icon: "✨", color: "#a855f7" },
  { id: "malls", label: "Malls", icon: "🛍️", color: "#ec4899" },
  { id: "restaurants", label: "Restaurants", icon: "🍽️", color: "#f97316" },
  { id: "hospitals", label: "Hospitals", icon: "🏥", color: "#10b981" },
  { id: "tourist", label: "Tourist Places", icon: "🏛️", color: "#06b6d4" },
  { id: "trending", label: "Trending", icon: "🔥", color: "#f59e0b" },
  { id: "events", label: "Events (Live)", icon: "🎟️", color: "#38bdf8" },
  { id: "movies", label: "Movies", icon: "🎬", color: "#e11d48" },
  { id: "concerts", label: "Concerts", icon: "🎵", color: "#8b5cf6" },
];

export default function ExploreBengaluruHub({
  apiBase,
  authToken,
  themeColors: C,
  onPlanToPlace,
  isMobile = false,
}) {
  const [category, setCategory] = useState("for_you");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feed, setFeed] = useState(null);

  const loadCategory = async (cat, forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const headers = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(
        `${apiBase}/api/explore/discover?category=${encodeURIComponent(cat)}&refresh=${forceRefresh ? "true" : "false"}`,
        { headers }
      );
      if (res.ok) {
        const data = await res.json();
        setFeed(data);
      }
    } catch (_) {
      // Fallback silently; keep existing feed if present
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadCategory(category, false);
  }, [category, authToken]);

  const items = feed?.items || [];
  const agentStatus = feed?.agent_status || {};
  const profileSummary = feed?.profile_summary || {};
  const activeCatMeta = EXPLORE_CATEGORIES.find((c) => c.id === category) || EXPLORE_CATEGORIES[0];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Header + Online Events Agent Telemetry */}
      <div
        style={{
          background: C.card,
          border: `1.5px solid ${C.border}`,
          borderRadius: 20,
          padding: isMobile ? 16 : 20,
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          alignItems: isMobile ? "flex-start" : "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 18 }}>🌆</span>
            <h2 style={{ margin: 0, fontSize: isMobile ? 18 : 22, fontWeight: 900, color: C.text }}>
              Explore Bengaluru · {feed?.date_label || "Today"}
            </h2>
            {feed?.personalized && (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  color: "#a855f7",
                  background: "rgba(168,85,247,0.14)",
                  border: "1px solid rgba(168,85,247,0.35)",
                  padding: "3px 9px",
                  borderRadius: 999,
                }}
              >
                ✨ Tailored to Your {profileSummary.journeys_analyzed || 0} Rides
              </span>
            )}
          </div>
          <p style={{ margin: "4px 0 0 0", fontSize: 12, color: C.muted }}>
            Daily rotating recommendations from your travel history + live Online Bengaluru Events, Movies & Concerts Agent.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "#10b981",
              background: "rgba(16,185,129,0.12)",
              border: "1px solid rgba(16,185,129,0.35)",
              padding: "6px 11px",
              borderRadius: 10,
            }}
          >
            ● Live Agent: {agentStatus.total_live_items || 0} live shows · {agentStatus.last_synced || "Synced"}
          </div>
          <button
            onClick={() => loadCategory(category, true)}
            disabled={refreshing}
            style={{
              background: "linear-gradient(135deg, #7c3aed, #ec4899)",
              border: "none",
              borderRadius: 10,
              padding: "7px 14px",
              color: "#fff",
              fontSize: 11.5,
              fontWeight: 800,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            {refreshing ? "Syncing Agent..." : "↻ Sync Live Events"}
          </button>
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {EXPLORE_CATEGORIES.map((c) => {
          const active = c.id === category;
          return (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              style={{
                padding: isMobile ? "7px 11px" : "8px 15px",
                borderRadius: 12,
                border: `1.5px solid ${active ? c.color : C.border2}`,
                background: active ? `${c.color}22` : C.surface,
                color: active ? c.color : C.text,
                fontSize: 12,
                fontWeight: active ? 800 : 600,
                cursor: "pointer",
                fontFamily: "inherit",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                transition: "all 0.2s",
              }}
            >
              <span>{c.icon}</span>
              <span>{c.label}</span>
              {(c.id === "events" || c.id === "movies" || c.id === "concerts") && (
                <span
                  style={{
                    fontSize: 9,
                    fontWeight: 900,
                    color: c.color,
                    background: `${c.color}20`,
                    padding: "2px 6px",
                    borderRadius: 999,
                  }}
                >
                  COMING SOON
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Coming Soon Empty State (Displays NO listings/information for Events, Movies & Concerts) */}
      {(category === "events" || category === "movies" || category === "concerts" || feed?.coming_soon) ? (
        <div
          style={{
            background: C.card,
            border: `1.5px solid ${activeCatMeta.color}55`,
            borderRadius: 22,
            padding: isMobile ? "38px 20px" : "56px 28px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ fontSize: 38 }}>{activeCatMeta.icon}</div>
          <span
            style={{
              background: activeCatMeta.color,
              color: "#ffffff",
              fontSize: 11,
              fontWeight: 900,
              letterSpacing: "0.08em",
              padding: "5px 14px",
              borderRadius: 999,
            }}
          >
            COMING SOON
          </span>
          <div style={{ fontSize: 20, fontWeight: 900, color: C.text }}>
            {activeCatMeta.label} in Bengaluru
          </div>
          <div style={{ fontSize: 13, color: C.muted, maxWidth: 420 }}>
            Coming Soon
          </div>
        </div>
      ) : loading ? (
        <div style={{ padding: 36, textAlign: "center", color: C.muted, fontWeight: 700 }}>
          Discovering fresh Bengaluru picks…
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isMobile ? "1fr" : "repeat(3, 1fr)",
            gap: 14,
          }}
        >
          {items.map((item) => {
            const catMeta = EXPLORE_CATEGORIES.find((x) => x.id === item.category) || activeCatMeta;
            const accent = catMeta.color;
            return (
              <div
                key={item.id || item.name}
                style={{
                  background: C.card,
                  border: `1.5px solid ${C.border}`,
                  borderRadius: 18,
                  padding: 16,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        color: accent,
                        background: `${accent}18`,
                        border: `1px solid ${accent}44`,
                        padding: "3px 8px",
                        borderRadius: 999,
                      }}
                    >
                      {catMeta.icon} {(item.category || category).toUpperCase()}
                    </span>
                    {item.is_live ? (
                      <span style={{ fontSize: 9.5, fontWeight: 800, color: "#10b981", background: "rgba(16,185,129,0.14)", padding: "3px 7px", borderRadius: 999 }}>
                        ● LIVE WEB
                      </span>
                    ) : (
                      item.rating && (
                        <span style={{ fontSize: 10.5, fontWeight: 800, color: "#f59e0b" }}>★ {item.rating}</span>
                      )
                    )}
                  </div>

                  <div style={{ fontSize: 14.5, fontWeight: 800, color: C.text, lineHeight: 1.35 }}>
                    {item.name}
                  </div>
                  <div style={{ fontSize: 11.5, color: C.muted, marginTop: 4, lineHeight: 1.45 }}>
                    {item.vibe}
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>
                    📍 {item.address} {item.distance_km != null ? `· ${item.distance_km} km` : ""}
                  </div>
                  <div
                    style={{
                      marginTop: 8,
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: accent,
                      background: `${accent}12`,
                      padding: "4px 8px",
                      borderRadius: 8,
                    }}
                  >
                    {item.reason}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, paddingTop: 6, borderTop: `1px solid ${C.border}` }}>
                  <button
                    onClick={() => onPlanToPlace?.(item.route_stop || item.name)}
                    style={{
                      flex: 1,
                      background: `linear-gradient(135deg, ${accent}, #7c3aed)`,
                      border: "none",
                      borderRadius: 10,
                      padding: "8px 10px",
                      color: "#fff",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    Plan Route →
                  </button>
                  {item.external_url && (
                    <a
                      href={item.external_url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        padding: "8px 10px",
                        borderRadius: 10,
                        border: `1px solid ${C.border2}`,
                        color: C.text,
                        fontSize: 11,
                        fontWeight: 700,
                        textDecoration: "none",
                      }}
                    >
                      Source ↗
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
