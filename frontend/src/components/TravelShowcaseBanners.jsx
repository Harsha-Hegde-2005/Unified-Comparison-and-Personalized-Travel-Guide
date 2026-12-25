import { useEffect, useState } from "react";
import heroImg from "../assets/hero.jpg";
import travelMetroImg from "../assets/travel_metro_skyline.jpg";
import travelBmtcImg from "../assets/travel_bmtc_boulevard.jpg";
import travelLandmarksImg from "../assets/travel_bengaluru_landmarks.jpg";

export const TRAVEL_GALLERY = [
  {
    id: "metro",
    title: "Namma Metro Twilight",
    tag: "PURPLE · GREEN · YELLOW · PINK",
    subtitle: "Bypass peak traffic effortlessly across 4 rapid rail corridors & elevated Pink Line stations.",
    corridor: { from: "Kempegowda Bus Station (Majestic)", to: "Whitefield (Kadugodi)" },
    image: travelMetroImg,
    color: "#a855f7",
  },
  {
    id: "bmtc",
    title: "BMTC Electric & Vajra Fleet",
    tag: "4,000+ ROUTES · ₹6+ FARES",
    subtitle: "Glide under Cubbon Park's rain-tree avenues with frequency-ranked direct & transfer buses.",
    corridor: { from: "Hosakerehalli Petrol Bunk", to: "Banashankari TTMC" },
    image: travelBmtcImg,
    color: "#10b981",
  },
  {
    id: "landmarks",
    title: "Vidhana Soudha & Lalbagh",
    tag: "GARDEN CITY EXPLORER",
    subtitle: "Multi-stop itinerary planning with real venue hours, open timings & honest arrival estimates.",
    corridor: { from: "Lalbagh Botanical Garden", to: "Vidhana Soudha" },
    image: travelLandmarksImg,
    color: "#ec4899",
  },
  {
    id: "city",
    title: "Connected Urban Hubs",
    tag: "DOOR-TO-DOOR COMPARE",
    subtitle: "Compare Ola, Uber, Namma Yatri, Rapido, BMTC & Metro side by side for any passenger count.",
    corridor: { from: "Indiranagar", to: "Electronic City" },
    image: heroImg,
    color: "#38bdf8",
  },
];

export const BENGALURU_QUOTES = [
  {
    quote: "“A developed country is not a place where the poor have cars. It's where the rich use public transportation.”",
    author: "Enrique Peñalosa · Urban Mobility Principle",
    vibe: "Ride Smart in Bengaluru",
  },
  {
    quote: "“Every quiet morning ride through Cubbon Park and Lalbagh reminds you why Namma Bengaluru moves best together.”",
    author: "BengaluruGo Civic Mobility Manifesto",
    vibe: "Cleaner Streets · Faster Commutes",
  },
  {
    quote: "“The real voyage of discovery consists not in seeking new landscapes, but in seeing your daily city with fresh eyes.”",
    author: "Marcel Proust · Transit Edition",
    vibe: "Explore 1,000+ Corridors",
  },
  {
    quote: "“Honest travel intelligence means knowing not just the cheapest ticket, but the bus that arrives when you need it.”",
    author: "BengaluruGo Routing Philosophy",
    vibe: "Frequency First · Zero Guesswork",
  },
];

export function DashboardPageNav({ activeView, setActiveView, themeColors, onPlan, isMobile = false }) {
  const pages = [
    { id: "home", label: "Overview", icon: "🏠" },
    { id: "explore", label: "Explore", icon: "🌆" },
    { id: "quick_actions", label: "Quick Actions", icon: "⚡" },
    { id: "recent_searches", label: "Recent Trips", icon: "🕒" },
    { id: "saved_places", label: "Saved Places", icon: "⭐" },
    { id: "my_garage", label: "My Garage", icon: "🚗" },
    { id: "digital_glovebox", label: "Glovebox", icon: "📁" },
  ];

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 10,
        marginBottom: 16,
        padding: "8px 10px",
        borderRadius: 16,
        background: themeColors.surface,
        border: `1px solid ${themeColors.border}`,
      }}
    >
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {pages.map((p) => {
          const isCur = activeView === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setActiveView(p.id)}
              style={{
                padding: isMobile ? "6px 10px" : "7px 14px",
                borderRadius: 10,
                border: `1px solid ${isCur ? themeColors.accent : "transparent"}`,
                background: isCur ? `${themeColors.accent}22` : "transparent",
                color: isCur ? themeColors.accent : themeColors.muted,
                fontSize: isMobile ? 11 : 12,
                fontWeight: isCur ? 800 : 700,
                cursor: "pointer",
                fontFamily: "inherit",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                transition: "all 0.2s",
              }}
            >
              <span>{p.icon}</span>
              <span>{p.label}</span>
            </button>
          );
        })}
      </div>

      {onPlan && (
        <button
          onClick={onPlan}
          style={{
            background: "linear-gradient(135deg, #7c3aed, #ec4899)",
            border: "none",
            borderRadius: 10,
            padding: "7px 14px",
            color: "#ffffff",
            fontSize: 11.5,
            fontWeight: 800,
            cursor: "pointer",
            fontFamily: "inherit",
            boxShadow: "0 4px 14px rgba(124, 58, 237, 0.35)",
          }}
        >
          🚀 Plan New Journey
        </button>
      )}
    </div>
  );
}

export function TravelGalleryQuoteDeck({ themeColors, onSelectRoute, isMobile = false, compact = false }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [quoteIdx, setQuoteIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setSlideIdx((p) => (p + 1) % TRAVEL_GALLERY.length);
    }, 5500);
    return () => clearInterval(t);
  }, []);

  const slide = TRAVEL_GALLERY[slideIdx];
  const q = BENGALURU_QUOTES[quoteIdx];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr" : "1.35fr 1fr",
        gap: 16,
        marginTop: compact ? 14 : 20,
      }}
    >
      {/* Left: Visual Bengaluru Travel Editorial Card with Prev/Next */}
      <div
        style={{
          position: "relative",
          borderRadius: 20,
          overflow: "hidden",
          minHeight: compact ? 190 : 240,
          border: `1.5px solid ${slide.color}44`,
          boxShadow: `0 14px 36px ${slide.color}18`,
          background: "#090d1a",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
        }}
      >
        <img
          key={slide.id}
          src={slide.image}
          alt={slide.title}
          className="ken-burns-img"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.72,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(180deg, rgba(8,10,20,0.18) 0%, rgba(8,10,20,0.55) 45%, rgba(8,10,20,0.95) 100%)",
          }}
        />

        {/* Slide switcher pills */}
        <div style={{ position: "relative", zIndex: 2, padding: compact ? "16px 18px" : "22px 24px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.08em",
                color: slide.color,
                background: "rgba(9, 13, 28, 0.85)",
                border: `1px solid ${slide.color}55`,
                padding: "4px 10px",
                borderRadius: 999,
              }}
            >
              {slide.tag}
            </span>
            <div style={{ display: "flex", gap: 5 }}>
              {TRAVEL_GALLERY.map((item, idx) => (
                <button
                  key={item.id}
                  onClick={() => setSlideIdx(idx)}
                  style={{
                    width: idx === slideIdx ? 20 : 8,
                    height: 8,
                    borderRadius: 999,
                    border: "none",
                    background: idx === slideIdx ? slide.color : "rgba(255,255,255,0.32)",
                    cursor: "pointer",
                    transition: "all 0.25s",
                  }}
                  title={item.title}
                />
              ))}
            </div>
          </div>

          <div style={{ fontSize: compact ? 17 : 21, fontWeight: 900, color: "#ffffff", letterSpacing: "-0.02em" }}>
            {slide.title}
          </div>
          <div style={{ fontSize: 12.5, color: "#cbd5e1", marginTop: 4, lineHeight: 1.5, maxWidth: 520 }}>
            {slide.subtitle}
          </div>

          {onSelectRoute && (
            <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button
                onClick={() => onSelectRoute(slide.corridor.from, slide.corridor.to)}
                style={{
                  background: `linear-gradient(135deg, ${slide.color}, #7c3aed)`,
                  border: "none",
                  borderRadius: 10,
                  padding: "7px 14px",
                  color: "#ffffff",
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Explore: {slide.corridor.from.split(" ")[0]} → {slide.corridor.to.split(" ")[0]} →
              </button>
              <button
                onClick={() => setSlideIdx((p) => (p + 1) % TRAVEL_GALLERY.length)}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "1px solid rgba(255,255,255,0.22)",
                  borderRadius: 10,
                  padding: "7px 12px",
                  color: "#f8fafc",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Next Scene →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Curated Quote + Iconic Quick Corridors Panel */}
      <div
        style={{
          background: themeColors.card,
          border: `1.5px solid ${themeColors.border}`,
          borderRadius: 20,
          padding: compact ? "16px 18px" : "22px 24px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 14,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <span style={{ fontSize: 10.5, fontWeight: 800, color: "#f59e0b", letterSpacing: "0.08em" }}>
              ✦ {q.vibe.toUpperCase()}
            </span>
            <button
              onClick={() => setQuoteIdx((p) => (p + 1) % BENGALURU_QUOTES.length)}
              style={{
                background: themeColors.surface,
                border: `1px solid ${themeColors.border2}`,
                borderRadius: 8,
                padding: "4px 10px",
                color: themeColors.muted,
                fontSize: 10.5,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Next Quote ↻
            </button>
          </div>
          <blockquote
            key={quoteIdx}
            style={{
              margin: 0,
              fontSize: compact ? 13 : 14.5,
              fontWeight: 600,
              color: themeColors.text,
              lineHeight: 1.6,
              fontStyle: "italic",
              animation: "slideUpSpring 0.35s ease",
            }}
          >
            {q.quote}
          </blockquote>
          <div style={{ fontSize: 11, color: themeColors.accent, fontWeight: 700, marginTop: 8 }}>— {q.author}</div>
        </div>

        <div style={{ borderTop: `1px solid ${themeColors.border}`, paddingTop: 12 }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: themeColors.muted, marginBottom: 8, letterSpacing: "0.06em" }}>
            POPULAR BENGALURU CORRIDORS
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {[
              { label: "Hosakerehalli → Banashankari", from: "Hosakerehalli Petrol Bunk", to: "Banashankari TTMC" },
              { label: "Majestic → Whitefield", from: "Kempegowda Bus Station", to: "Whitefield" },
              { label: "Silk Board → E-City", from: "Central Silk Board", to: "Electronic City" },
            ].map((cor) => (
              <button
                key={cor.label}
                onClick={() => onSelectRoute?.(cor.from, cor.to)}
                style={{
                  background: themeColors.surface,
                  border: `1px solid ${themeColors.border2}`,
                  borderRadius: 999,
                  padding: "5px 11px",
                  fontSize: 11,
                  fontWeight: 700,
                  color: themeColors.text,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                🧭 {cor.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function QuickActionsFullWorkspace({
  Ic,
  themeColors,
  onBackToHome,
  setActiveView,
  onPlan,
  onSelectRoute,
  onOpenLiveMap,
  onOpenFareGuide,
  onOpenWeather,
  onOpenSearchSaved,
  onOpenStopsInfo,
  onOpenRouteLookup,
  isMobile = false,
}) {
  const [heroIdx, setHeroIdx] = useState(2); // landmarks default
  const activeArt = TRAVEL_GALLERY[heroIdx];
  const [quoteIdx, setQuoteIdx] = useState(0);
  const q = BENGALURU_QUOTES[quoteIdx];

  const tools = [
    {
      id: "live_map",
      label: "Live Transit Radar & Map",
      sub: "Watch real-time BMTC buses, Namma Metro Purple/Green/Yellow/Pink lines & corridor overlays.",
      tag: "GTFS-RT LIVE",
      icon: "gps",
      color: "#10b981",
      bg: "rgba(16, 185, 129, 0.14)",
      onClick: onOpenLiveMap,
    },
    {
      id: "fare_guide",
      label: "Official Fare Matrix",
      sub: "2025/26 BMTC ₹6+ Ordinary & Vajra AC slabs, Namma Metro ₹10–₹90 slabs & Day/Monthly Passes.",
      tag: "TRANSPARENT",
      icon: "table",
      color: "#38bdf8",
      bg: "rgba(56, 189, 248, 0.14)",
      onClick: onOpenFareGuide,
    },
    {
      id: "alerts",
      label: "Weather & Road Delays",
      sub: "Live Bengaluru precipitation risk, peak-hour congestion advisories & mode recommendations.",
      tag: "LIVE CONDITIONS",
      icon: "bell",
      color: "#f59e0b",
      bg: "rgba(245, 158, 11, 0.14)",
      onClick: onOpenWeather,
    },
    {
      id: "search_saved_routes",
      label: "Saved Trips Filter",
      sub: "Search and launch your bookmarked home-to-office or college commutes in one tap.",
      tag: "BOOKMARKS",
      icon: "search",
      color: "#a855f7",
      bg: "rgba(168, 85, 247, 0.14)",
      onClick: onOpenSearchSaved,
    },
    {
      id: "search_place",
      label: "Stop & Station Explorer",
      sub: "Inspect nearest BMTC bus stops, metro interchanges & walking distances anywhere in Bengaluru.",
      tag: "4,000+ STOPS",
      icon: "gps",
      color: "#ec4899",
      bg: "rgba(236, 72, 153, 0.14)",
      onClick: onOpenStopsInfo,
    },
    {
      id: "route_lookup_journey",
      label: "Point-to-Point Route Lookup",
      sub: "Inspect full stop lists & Inbound / Outbound timetables for any BMTC route number or Metro station.",
      tag: "INBOUND · OUTBOUND",
      icon: "route",
      color: "#6366f1",
      bg: "rgba(99, 102, 241, 0.14)",
      onClick: onOpenRouteLookup,
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <DashboardPageNav
        activeView="quick_actions"
        setActiveView={setActiveView}
        themeColors={themeColors}
        onPlan={onPlan}
        isMobile={isMobile}
      />

      {/* Header + Featured Visual Quote Split */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "1.25fr 1fr",
          gap: 16,
        }}
      >
        {/* Visual Travel Banner */}
        <div
          style={{
            position: "relative",
            borderRadius: 22,
            overflow: "hidden",
            minHeight: isMobile ? 190 : 210,
            border: `1.5px solid ${activeArt.color}55`,
            boxShadow: `0 16px 40px ${activeArt.color}20`,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            padding: isMobile ? 18 : 24,
            background: "#0a0d1b",
          }}
        >
          <img
            key={activeArt.id}
            src={activeArt.image}
            alt={activeArt.title}
            className="ken-burns-img"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.78 }}
          />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(8,10,20,0.18) 0%, rgba(8,10,20,0.92) 100%)" }} />
          <div style={{ position: "relative", zIndex: 2 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", color: activeArt.color, background: "rgba(9,13,28,0.85)", padding: "4px 10px", borderRadius: 999, border: `1px solid ${activeArt.color}55` }}>
                ⚡ QUICK ACTIONS & TRANSIT COMMAND CENTER
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                {TRAVEL_GALLERY.map((g, i) => (
                  <button
                    key={g.id}
                    onClick={() => setHeroIdx(i)}
                    style={{
                      padding: "3px 8px",
                      borderRadius: 999,
                      border: `1px solid ${i === heroIdx ? g.color : "rgba(255,255,255,0.2)"}`,
                      background: i === heroIdx ? `${g.color}30` : "rgba(9,13,28,0.65)",
                      color: "#fff",
                      fontSize: 10,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>
            <h2 style={{ fontSize: isMobile ? 20 : 24, fontWeight: 900, color: "#ffffff", margin: 0 }}>{activeArt.title}</h2>
            <p style={{ fontSize: 12.5, color: "#cbd5e1", marginTop: 4, lineHeight: 1.5 }}>{activeArt.subtitle}</p>
          </div>
        </div>

        {/* Inspirational Quote + Corridor Quick Launch */}
        <div
          style={{
            background: themeColors.card,
            border: `1.5px solid ${themeColors.border}`,
            borderRadius: 22,
            padding: isMobile ? 18 : 22,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 10.5, fontWeight: 800, color: "#f59e0b", letterSpacing: "0.08em" }}>
                ✦ TRANSIT WISDOM · {q.vibe.toUpperCase()}
              </span>
              <button
                onClick={() => setQuoteIdx((p) => (p + 1) % BENGALURU_QUOTES.length)}
                style={{
                  background: themeColors.surface,
                  border: `1px solid ${themeColors.border2}`,
                  borderRadius: 8,
                  padding: "4px 10px",
                  color: themeColors.muted,
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Inspire Me ↻
              </button>
            </div>
            <p style={{ fontSize: 14, fontWeight: 600, color: themeColors.text, fontStyle: "italic", lineHeight: 1.6, margin: 0 }}>
              {q.quote}
            </p>
            <div style={{ fontSize: 11.5, color: themeColors.accent, fontWeight: 700, marginTop: 8 }}>— {q.author}</div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              onClick={onBackToHome}
              style={{
                background: themeColors.surface,
                border: `1px solid ${themeColors.border2}`,
                borderRadius: 10,
                padding: "8px 14px",
                color: themeColors.text,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              ← Overview
            </button>
            <button
              onClick={() => onSelectRoute?.(activeArt.corridor.from, activeArt.corridor.to)}
              style={{
                flex: 1,
                background: "linear-gradient(135deg, #7c3aed, #ec4899)",
                border: "none",
                borderRadius: 10,
                padding: "8px 14px",
                color: "#ffffff",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Test {activeArt.corridor.from.split(" ")[0]} → {activeArt.corridor.to.split(" ")[0]} →
            </button>
          </div>
        </div>
      </div>

      {/* Expanded 6-Card Transit Tools Grid (Full Screen Balance) */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3, 1fr)", gap: 14 }}>
        {tools.map((act) => (
          <button
            key={act.id}
            onClick={act.onClick}
            className="showcase-card"
            style={{
              textAlign: "left",
              border: `1.5px solid ${themeColors.border}`,
              borderRadius: 20,
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 14,
              background: themeColors.card,
              cursor: "pointer",
              fontFamily: "inherit",
              minHeight: 158,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = `${act.color}70`;
              e.currentTarget.style.boxShadow = `0 12px 28px ${act.color}20`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = themeColors.border;
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
              <div style={{ width: 42, height: 42, borderRadius: 13, background: act.bg, border: `1px solid ${act.color}40`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Ic n={act.icon} s={18} c={act.color} sw={2.2} />
              </div>
              <span style={{ fontSize: 10, fontWeight: 800, color: act.color, background: act.bg, padding: "4px 10px", borderRadius: 999 }}>
                {act.tag}
              </span>
            </div>

            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: themeColors.text, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span>{act.label}</span>
                <span style={{ color: act.color }}>→</span>
              </div>
              <div style={{ fontSize: 12, color: themeColors.muted, marginTop: 5, lineHeight: 1.5 }}>{act.sub}</div>
            </div>
          </button>
        ))}
      </div>

      {/* Bottom Live Transit Status Strip */}
      <div
        style={{
          background: themeColors.surface,
          border: `1px solid ${themeColors.border}`,
          borderRadius: 16,
          padding: "14px 18px",
          display: "grid",
          gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(4, 1fr)",
          gap: 12,
        }}
      >
        {[
          { label: "BMTC Ordinary", val: "₹6 – ₹32 · 05:00–23:30", color: "#38bdf8" },
          { label: "Namma Metro", val: "Purple · Green · Yellow · Pink", color: "#ec4899" },
          { label: "Pink Line Open", val: "6 Elevated Stations Active", color: "#f472b6" },
          { label: "Ride Partners", val: "Ola · Uber · Namma Yatri · Rapido", color: "#10b981" },
        ].map((st) => (
          <div key={st.label} style={{ padding: "6px 8px", borderLeft: `3px solid ${st.color}` }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: themeColors.text }}>{st.label}</div>
            <div style={{ fontSize: 10.5, color: themeColors.muted, marginTop: 2 }}>{st.val}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
