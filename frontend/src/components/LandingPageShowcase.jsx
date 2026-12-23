import { useEffect, useRef, useState } from "react";
import heroImg from "../assets/hero.jpg";
import travelMetroImg from "../assets/travel_metro_skyline.jpg";
import travelBmtcImg from "../assets/travel_bmtc_boulevard.jpg";
import travelLandmarksImg from "../assets/travel_bengaluru_landmarks.jpg";
import { BENGALURU_QUOTES } from "./TravelShowcaseBanners";

const HERO_TICKERS = [
  {
    route: "Hosakerehalli → Banashankari TTMC",
    mode: "BMTC Direct",
    meta: "₹6 – ₹12 · ~14 min · Live Radar",
    color: "#38bdf8",
  },
  {
    route: "Majestic → Whitefield (Kadugodi)",
    mode: "Namma Metro Purple",
    meta: "8 min peak headway · ₹50 · Zero traffic",
    color: "#a855f7",
  },
  {
    route: "Kalena Agrahara → Tavarekere",
    mode: "Elevated Pink Line",
    meta: "6 Operational Stations · ₹10 – ₹25",
    color: "#ec4899",
  },
  {
    route: "Indiranagar → Electronic City",
    mode: "Cab · Metro Combo",
    meta: "Ola · Uber · Namma Yatri · Rapido Tariffs",
    color: "#10b981",
  },
];

const PINK_STATIONS = [
  "Kalena Agrahara",
  "Hulimavu",
  "IIM Bangalore",
  "JP Nagar 4th Phase",
  "Jayadeva Hospital",
  "Tavarekere",
];

const ABOUT_CHAPTERS = [
  {
    id: "mission",
    step: "01",
    title: "Built for Namma Bengaluru's Real Commutes",
    tag: "THE MISSION",
    color: "#a855f7",
    headline: "One honest dashboard instead of 5 disconnected transit apps.",
    body: "Commuters in Bengaluru juggle BMTC timetables, 4 Namma Metro corridors, surging cabs, autos, and bike taxis without knowing true total door-to-door time or fare. BengaluruGo unifies every mode on live city topology so every decision is fast, transparent, and verifiable.",
    highlights: ["Unified door-to-door comparison", "Walkability & transfer-aware legs", "Multi-passenger bike exclusion safety"],
  },
  {
    id: "topology",
    step: "02",
    title: "GTFS Frequency Graph & Bidirectional Schedules",
    tag: "ROUTING ENGINE",
    color: "#38bdf8",
    headline: "Frequent corridors beat rare one-bus traps.",
    body: "Instead of suggesting an infrequent bus that arrives once every few hours, our BMTC solver scores trip count and headway alongside cost—prioritizing reliable frequent feeder + trunk transfers across both Inbound and Outbound routes.",
    highlights: ["Inbound & Outbound Bus & Metro views", "Stop-level live GPS radar", "Closest stop snap accuracy"],
  },
  {
    id: "tariffs",
    step: "03",
    title: "Official Bengaluru Fares & Partner Simulation",
    tag: "ECONOMICS & DATA",
    color: "#10b981",
    headline: "Transparent ₹6+ BMTC stages and live cab rate cards.",
    body: "Includes Bengaluru 2025/2026 Ordinary (₹6+) & Vajra AC stage slabs, Namma Metro ₹10–₹90 slabs with 5% Smart Card discount, and official Ola, Uber, Namma Yatri, and Rapido tariff structures inside the interactive Partner Simulation Studio.",
    highlights: ["BMTC Ordinary ₹6+ & Vajra AC", "Namma Metro 4 corridors + Pink Line", "Partner Simulation Studio"],
  },
  {
    id: "ai",
    step: "04",
    title: "RIAR Copilot, GPS Ride Calendar & Cloud Glovebox",
    tag: "INTELLIGENCE & CLOUD",
    color: "#ec4899",
    headline: "Strict zero-hallucination AI grounded in live engines.",
    body: "Our Retrieve → Interpret/Clarify → Act → Respond (RIAR) copilot checks opening hours and return deadlines for multi-stop Bengaluru day trips, tracks GPS-verified completed rides on your calendar, and secures driving documents inside a 10 MB Cloud Glovebox.",
    highlights: ["Clarify-first multi-stop itinerary planner", "GPS-verified Ride Calendar & Spend analytics", "Encrypted Cloud Glovebox & Garage"],
  },
];

function useScrollReveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll(".reveal-block"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return undefined;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  });
}

function CountUpStat({ target, suffix = "", label }) {
  const [val, setVal] = useState(target);
  const startedRef = useRef(false);
  const elRef = useRef(null);

  useEffect(() => {
    const node = elRef.current;
    if (!node || !("IntersectionObserver" in window)) return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !startedRef.current) {
          startedRef.current = true;
          const duration = 950;
          const startTs = performance.now();
          const step = (now) => {
            const p = Math.min(1, (now - startTs) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            setVal(Math.round(target * eased));
            if (p < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
          obs.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [target]);

  return (
    <div ref={elRef} style={{ textAlign: "center" }}>
      <div
        className="tabular-nums"
        style={{
          fontSize: 26,
          fontWeight: 900,
          background: "linear-gradient(120deg, #ffffff 10%, #d8b4fe 60%, #6ee7b7 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          fontFamily: "'Outfit', sans-serif",
          lineHeight: 1.15,
        }}
      >
        {val.toLocaleString()}
        {suffix}
      </div>
      <div style={{ fontSize: 11.5, color: "#94a3b8", fontWeight: 600, marginTop: 4 }}>{label}</div>
    </div>
  );
}

export default function LandingPageShowcase({
  Ic,
  onLoginClick,
  onSignUpClick,
  onTriggerTransition,
  initialView = "home",
  isLoggedIn = false,
  onBackToApp = null,
  isMobile = false,
}) {
  const [viewMode, setViewMode] = useState(initialView); // "home" | "about"
  const [transitioning, setTransitioning] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [activeChapter, setActiveChapter] = useState("mission");
  const [selectedLine, setSelectedLine] = useState("Pink");

  useScrollReveal();

  useEffect(() => {
    const id = setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % HERO_TICKERS.length);
    }, 3200);
    return () => clearInterval(id);
  }, []);

  const switchView = (nextView, scrollTargetId = null) => {
    if (nextView === viewMode) {
      if (scrollTargetId) {
        const el = document.getElementById(scrollTargetId);
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }
      return;
    }
    setTransitioning(true);
    setTimeout(() => {
      setViewMode(nextView);
      window.scrollTo({ top: 0, behavior: "instant" });
      setTimeout(() => {
        setTransitioning(false);
        if (scrollTargetId) {
          setTimeout(() => {
            const el = document.getElementById(scrollTargetId);
            if (el) el.scrollIntoView({ behavior: "smooth" });
          }, 80);
        }
      }, 120);
    }, 220);
  };

  const handleAuthAction = (cb) => {
    if (onTriggerTransition) {
      onTriggerTransition(cb);
    } else {
      cb?.();
    }
  };

  const services = [
    { name: "BMTC Bus", desc: "4,000+ GTFS Corridors & Live Radar", price: "₹6 – ₹32 · Vajra AC ₹15+", icon: "bus", color: "#38bdf8", glow: "rgba(56, 189, 248, 0.25)" },
    { name: "Namma Metro", desc: "Purple, Green, Yellow & Pink (6 Stns)", price: "₹10 – ₹90 · 5% Smart Card", icon: "metro", color: "#a855f7", glow: "rgba(168, 85, 247, 0.28)" },
    { name: "Cabs & Auto", desc: "Ola, Uber, Namma Yatri & Rapido", price: "Real 2025/26 Rate Cards", icon: "cab", color: "#f59e0b", glow: "rgba(245, 158, 11, 0.25)" },
    { name: "Personal Drive", desc: "Fuel Cost + Real-Time Traffic", price: "EV, Petrol & Diesel Modes", icon: "car", color: "#10b981", glow: "rgba(16, 185, 129, 0.25)" },
    { name: "Multi-Modal", desc: "Cab / Walk + Metro / Bus Combo", price: "Shortest Total Time", icon: "transfer", color: "#ec4899", glow: "rgba(236, 72, 153, 0.28)" },
  ];

  const capabilities = [
    { title: "Live Radar & Inbound/Outbound", desc: "Track active BMTC buses and inspect bidirectional bus & metro departure boards.", icon: "clock", color: "#a855f7" },
    { title: "RIAR AI Copilot", desc: "Strict zero-hallucination assistant that clarifies missing origins and checks POI hours.", icon: "sparkles", color: "#ec4899" },
    { title: "Partner Strategy Simulator", desc: "Live Ola, Uber, Namma Yatri & Rapido fleet simulation for smart feeder promos.", icon: "transfer", color: "#10b981" },
    { title: "GPS Ride Calendar", desc: "Only verified source-to-destination GPS rides log to your expense calendar.", icon: "now", color: "#f59e0b" },
    { title: "10 MB Cloud Glovebox", desc: "Store RC, DL, Insurance & PUC securely across web and mobile garage profiles.", icon: "user", color: "#38bdf8" },
  ];

  const metroLinesInfo = {
    Purple: { name: "Purple Line", color: "#9333ea", terminals: "Challaghatta ↔ Whitefield (Kadugodi)", headway: "8 min Peak · 10 min Off-Peak", status: "Full 37 Stations Operational" },
    Green: { name: "Green Line", color: "#16a34a", terminals: "Madavara ↔ Silk Institute", headway: "8 min Peak · 10 min Off-Peak", status: "Full 32 Stations Operational" },
    Yellow: { name: "Yellow Line", color: "#eab308", terminals: "Rashtriya Vidyalaya Road ↔ Bommasandra", headway: "15 min Peak · 20 min Off-Peak", status: "16 Stations Operational" },
    Pink: { name: "Pink Line", color: "#ec4899", terminals: "Kalena Agrahara ↔ Tavarekere", headway: "15 min Peak · 20 min Off-Peak", status: "6 Elevated Stations Operational" },
  };

  const ticker = HERO_TICKERS[tickerIdx];
  const chapter = ABOUT_CHAPTERS.find((c) => c.id === activeChapter) || ABOUT_CHAPTERS[0];
  const activeMetroObj = metroLinesInfo[selectedLine];

  return (
    <div
      style={{
        background: "#070913",
        color: "#f8fafc",
        fontFamily: "'Plus Jakarta Sans', 'Outfit', sans-serif",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        overflowX: "hidden",
        maxWidth: "100vw",
        position: "relative",
      }}
    >
      {/* Ambient Background Nebula Glows */}
      <div
        style={{
          position: "fixed",
          width: 520,
          height: 520,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(124,58,237,0.18), transparent 68%)",
          top: -120,
          left: -140,
          filter: "blur(40px)",
          animation: "floatSlow 11s ease-in-out infinite",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      <div
        style={{
          position: "fixed",
          width: 480,
          height: 480,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(236,72,153,0.14), transparent 68%)",
          bottom: -140,
          right: -120,
          filter: "blur(42px)",
          animation: "floatReverse 13s ease-in-out infinite",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      {/* Smooth View Switch Wipe Overlay */}
      {transitioning && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "radial-gradient(circle at center, rgba(124,58,237,0.32), rgba(7,9,19,0.92))",
            backdropFilter: "blur(12px)",
            animation: "bgFadeIn 0.2s ease-out forwards",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Sticky Frosted Cosmic Navbar */}
      <header
        style={{
          background: "rgba(9, 12, 24, 0.78)",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          padding: isMobile ? "0 16px" : "0 44px",
          height: isMobile ? 64 : 76,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          position: "sticky",
          top: 0,
          zIndex: 200,
        }}
      >
        {/* Brand Logo */}
        <div
          style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}
          onClick={() => switchView("home", "home")}
        >
          <div
            style={{
              width: isMobile ? 38 : 44,
              height: isMobile ? 38 : 44,
              borderRadius: 13,
              background: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 0 22px rgba(124, 58, 237, 0.45)",
            }}
          >
            <Ic n="bus" s={isMobile ? 18 : 20} c="white" sw={2.2} />
          </div>
          <div>
            <div style={{ fontWeight: 900, fontSize: isMobile ? 15 : 17, color: "#ffffff", letterSpacing: "-0.02em", lineHeight: 1.15 }}>
              BengaluruGo
            </div>
            <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 600 }}>Unified Mobility & RIAR AI</div>
          </div>
        </div>

        {/* Navigation Links */}
        {!isMobile && (
          <nav style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.04)", padding: 5, borderRadius: 999, border: "1px solid rgba(255,255,255,0.07)" }}>
            {[
              { id: "home", label: "Home", targetView: "home", scroll: "home" },
              { id: "services", label: "Transit Modes", targetView: "home", scroll: "services" },
              { id: "features", label: "Capabilities", targetView: "home", scroll: "features" },
              { id: "about", label: "About Us", targetView: "about", scroll: null },
            ].map((nav) => {
              const isActive = (nav.id === "about" && viewMode === "about") || (nav.id === "home" && viewMode === "home");
              return (
                <button
                  key={nav.id}
                  onClick={() => switchView(nav.targetView, nav.scroll)}
                  style={{
                    background: isActive ? "linear-gradient(135deg, rgba(124,58,237,0.32), rgba(236,72,153,0.22))" : "transparent",
                    border: `1px solid ${isActive ? "rgba(168,85,247,0.45)" : "transparent"}`,
                    borderRadius: 999,
                    padding: "8px 16px",
                    fontSize: 13,
                    fontWeight: 700,
                    color: isActive ? "#ffffff" : "#94a3b8",
                    cursor: "pointer",
                    fontFamily: "inherit",
                    transition: "all 0.22s ease",
                  }}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 8 : 12 }}>
          {isMobile && (
            <button
              onClick={() => switchView(viewMode === "about" ? "home" : "about")}
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.14)",
                borderRadius: 10,
                padding: "7px 11px",
                color: "#e2e8f0",
                fontWeight: 700,
                fontSize: 11.5,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              {viewMode === "about" ? "Home" : "About"}
            </button>
          )}

          {isLoggedIn && onBackToApp ? (
            <button
              onClick={onBackToApp}
              className="shimmer-cta"
              style={{
                background: "linear-gradient(135deg, #10b981, #059669)",
                border: "none",
                borderRadius: 12,
                padding: isMobile ? "8px 14px" : "10px 20px",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: isMobile ? 12 : 13,
                cursor: "pointer",
                boxShadow: "0 8px 20px rgba(16,185,129,0.3)",
                fontFamily: "inherit",
              }}
            >
              Return to App →
            </button>
          ) : (
            <>
              <button
                onClick={() => handleAuthAction(onLoginClick)}
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.16)",
                  borderRadius: 12,
                  padding: isMobile ? "8px 12px" : "10px 18px",
                  color: "#f8fafc",
                  fontWeight: 700,
                  fontSize: isMobile ? 12 : 13,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "inherit",
                  transition: "all 0.2s",
                }}
              >
                <Ic n="user" s={13} c="currentColor" /> Sign In
              </button>
              <button
                onClick={() => handleAuthAction(onSignUpClick)}
                className="shimmer-cta"
                style={{
                  background: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)",
                  border: "none",
                  borderRadius: 12,
                  padding: isMobile ? "8px 14px" : "10px 22px",
                  color: "#ffffff",
                  fontWeight: 800,
                  fontSize: isMobile ? 12 : 13,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  boxShadow: "0 8px 24px rgba(124, 58, 237, 0.42)",
                  fontFamily: "inherit",
                }}
              >
                <Ic n="users" s={13} c="#ffffff" /> Get Started
              </button>
            </>
          )}
        </div>
      </header>

      {/* MAIN VIEW SWITCHER: HOME vs DEDICATED ABOUT PAGE */}
      <main style={{ flex: 1, position: "relative", zIndex: 1 }}>
        {viewMode === "home" ? (
          <div key="view-home" className="page-stage-enter">
            {/* ── HERO SECTION ────────────────────────────────────────────── */}
            <section
              id="home"
              style={{
                padding: isMobile ? "34px 16px 42px" : "68px 44px 76px",
                position: "relative",
                background:
                  "radial-gradient(ellipse at 18% 15%, rgba(124,58,237,0.22), transparent 55%), radial-gradient(ellipse at 85% 75%, rgba(16,185,129,0.12), transparent 50%)",
                borderBottom: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              <div
                style={{
                  maxWidth: 1280,
                  margin: "0 auto",
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "1.08fr 1.15fr",
                  gap: isMobile ? 28 : 48,
                  alignItems: "center",
                }}
              >
                {/* Hero Left Copy */}
                <div>
                  <div
                    className="hero-stagger-1"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "6px 14px",
                      borderRadius: 999,
                      background: "rgba(124, 58, 237, 0.14)",
                      border: "1px solid rgba(168, 85, 247, 0.42)",
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      color: "#e9d5ff",
                      marginBottom: 18,
                    }}
                  >
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981", animation: "livePulse 1.5s infinite" }} />
                    BENGALURU MULTIMODAL MOBILITY ENGINE
                  </div>

                  <h1
                    className="hero-stagger-1"
                    style={{
                      fontSize: isMobile ? 34 : 56,
                      fontWeight: 900,
                      color: "#ffffff",
                      lineHeight: 1.08,
                      margin: 0,
                      letterSpacing: "-0.04em",
                      fontFamily: "'Outfit', sans-serif",
                    }}
                  >
                    Smart Routes.
                    <br />
                    <span className="animated-gradient-text">Better Journeys.</span>
                  </h1>

                  <p
                    className="hero-stagger-2"
                    style={{
                      color: "#94a3b8",
                      fontSize: isMobile ? 14 : 17,
                      lineHeight: 1.65,
                      margin: "20px 0 24px",
                      maxWidth: 540,
                      fontWeight: 500,
                    }}
                  >
                    Navigate Namma Bengaluru effortlessly across live BMTC buses, Purple/Green/Yellow/Pink Metro lines, transparent Ola · Uber · Namma Yatri · Rapido fares, and an AI Copilot that never guesses.
                  </p>

                  {/* Live Animated Corridor Ticker */}
                  <div
                    className="hero-stagger-2"
                    style={{
                      background: "rgba(15, 23, 42, 0.72)",
                      border: `1px solid ${ticker.color}55`,
                      borderRadius: 16,
                      padding: "12px 16px",
                      marginBottom: 26,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      boxShadow: `0 10px 30px ${ticker.color}18`,
                      transition: "border-color 0.4s ease, box-shadow 0.4s ease",
                    }}
                  >
                    <div key={tickerIdx} style={{ animation: "slideUpSpring 0.45s cubic-bezier(0.22,1,0.36,1)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 10, fontWeight: 800, color: ticker.color, background: `${ticker.color}20`, padding: "3px 8px", borderRadius: 999 }}>
                          {ticker.mode}
                        </span>
                        <span style={{ fontSize: 13, fontWeight: 800, color: "#f8fafc" }}>{ticker.route}</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 4, fontWeight: 600 }}>{ticker.meta}</div>
                    </div>
                    <div style={{ display: "flex", gap: 4 }}>
                      {HERO_TICKERS.map((_, i) => (
                        <span
                          key={i}
                          style={{
                            width: i === tickerIdx ? 16 : 6,
                            height: 6,
                            borderRadius: 999,
                            background: i === tickerIdx ? ticker.color : "rgba(255,255,255,0.18)",
                            transition: "all 0.3s ease",
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Hero CTAs */}
                  <div className="hero-stagger-3" style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                    <button
                      onClick={() => handleAuthAction(onSignUpClick)}
                      className="shimmer-cta"
                      style={{
                        background: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)",
                        border: "none",
                        color: "#ffffff",
                        borderRadius: 14,
                        padding: isMobile ? "13px 20px" : "15px 28px",
                        fontSize: 14,
                        fontWeight: 800,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        boxShadow: "0 12px 30px rgba(124, 58, 237, 0.45)",
                        fontFamily: "inherit",
                      }}
                    >
                      Launch Trip Planner <Ic n="arrow" s={14} c="#ffffff" sw={2.5} />
                    </button>

                    <button
                      onClick={() => switchView("about")}
                      style={{
                        background: "rgba(255,255,255,0.06)",
                        border: "1.5px solid rgba(168,85,247,0.45)",
                        color: "#f8fafc",
                        borderRadius: 14,
                        padding: isMobile ? "13px 18px" : "15px 24px",
                        fontSize: 14,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontFamily: "inherit",
                        transition: "all 0.25s",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "rgba(124,58,237,0.18)";
                        e.currentTarget.style.transform = "translateY(-2px)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "rgba(255,255,255,0.06)";
                        e.currentTarget.style.transform = "none";
                      }}
                    >
                      Explore About Story <Ic n="sparkles" s={14} c="#d8b4fe" />
                    </button>
                  </div>
                </div>

                {/* Hero Right Interactive Visual Viewport */}
                <div className="hero-stagger-4" style={{ position: "relative", height: isMobile ? 270 : 450 }}>
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      borderRadius: 28,
                      overflow: "hidden",
                      position: "relative",
                      border: "1.5px solid rgba(168,85,247,0.35)",
                      boxShadow: "0 28px 70px rgba(0,0,0,0.6), 0 0 50px rgba(124,58,237,0.22)",
                    }}
                  >
                    <img
                      src={heroImg}
                      alt="Bengaluru Cityscape"
                      className="ken-burns-img"
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background:
                          "linear-gradient(180deg, rgba(7,9,19,0.25) 0%, rgba(7,9,19,0.3) 55%, rgba(7,9,19,0.92) 100%)",
                      }}
                    />

                    {/* Animated Transit Arcs Overlay */}
                    <svg
                      viewBox="0 0 400 220"
                      style={{
                        position: "absolute",
                        inset: 0,
                        width: "100%",
                        height: "100%",
                        pointerEvents: "none",
                      }}
                    >
                      <path
                        d="M 40 165 Q 190 40 355 95"
                        fill="none"
                        stroke="#a855f7"
                        strokeWidth="3"
                        strokeDasharray="10 8"
                        style={{ animation: "routeDashFlow 1.4s linear infinite" }}
                      />
                      <path
                        d="M 65 80 Q 210 175 340 145"
                        fill="none"
                        stroke="#ec4899"
                        strokeWidth="2.5"
                        strokeDasharray="8 8"
                        style={{ animation: "routeDashFlow 1.8s linear infinite" }}
                      />
                      <circle cx="40" cy="165" r="6" fill="#10b981" />
                      <circle cx="195" cy="96" r="5" fill="#f59e0b" />
                      <circle cx="355" cy="95" r="6" fill="#38bdf8" />
                    </svg>

                    {/* Floating HUD Strip inside Hero Graphic */}
                    <div
                      style={{
                        position: "absolute",
                        bottom: 18,
                        left: 18,
                        right: 18,
                        display: "grid",
                        gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(4, 1fr)",
                        gap: 10,
                      }}
                    >
                      {[
                        { label: "Live Radar", sub: "BMTC GTFS-RT", color: "#38bdf8" },
                        { label: "Pink Line", sub: "6 Elevated Stns", color: "#ec4899" },
                        { label: "Fair Tariffs", sub: "Ola/Uber/NY/Rapido", color: "#f59e0b" },
                        { label: "RIAR Copilot", sub: "Zero Guessing", color: "#10b981" },
                      ].map((hud) => (
                        <div
                          key={hud.label}
                          style={{
                            background: "rgba(9, 13, 28, 0.84)",
                            backdropFilter: "blur(10px)",
                            border: `1px solid ${hud.color}45`,
                            borderRadius: 14,
                            padding: "10px 12px",
                          }}
                        >
                          <div style={{ fontSize: 11.5, fontWeight: 800, color: "#ffffff" }}>{hud.label}</div>
                          <div style={{ fontSize: 10, fontWeight: 600, color: hud.color, marginTop: 2 }}>{hud.sub}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ── TRANSIT SERVICES SECTION ────────────────────────────────── */}
            <section id="services" style={{ padding: isMobile ? "46px 16px" : "78px 44px", background: "#090c18" }}>
              <div style={{ maxWidth: 1240, margin: "0 auto" }}>
                <div className="reveal-block" style={{ textAlign: "center", marginBottom: 40 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: "#a855f7", letterSpacing: "0.14em" }}>ALL MODES COMPARED SIDE-BY-SIDE</span>
                  <h2 style={{ fontSize: isMobile ? 24 : 34, fontWeight: 900, color: "#ffffff", margin: "8px 0 0", fontFamily: "'Outfit', sans-serif" }}>
                    Explore Bengaluru Transit Options
                  </h2>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(5, 1fr)", gap: 16 }}>
                  {services.map((s, idx) => (
                    <div
                      key={s.name}
                      onClick={() => handleAuthAction(onLoginClick)}
                      className="reveal-block showcase-card"
                      style={{
                        transitionDelay: `${idx * 70}ms`,
                        background: "rgba(17, 22, 42, 0.78)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: 22,
                        padding: "24px 20px",
                        cursor: "pointer",
                        position: "relative",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        boxShadow: "0 12px 30px rgba(0,0,0,0.22)",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = `${s.color}88`;
                        e.currentTarget.style.boxShadow = `0 18px 40px ${s.glow}`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                        e.currentTarget.style.boxShadow = "0 12px 30px rgba(0,0,0,0.22)";
                      }}
                    >
                      <div>
                        <div
                          style={{
                            width: 46,
                            height: 46,
                            borderRadius: 14,
                            background: `${s.color}1e`,
                            border: `1px solid ${s.color}44`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            marginBottom: 16,
                          }}
                        >
                          <Ic n={s.icon} s={20} c={s.color} sw={2.2} />
                        </div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: "#ffffff" }}>{s.name}</div>
                        <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 6, lineHeight: 1.5 }}>{s.desc}</div>
                      </div>
                      <div style={{ marginTop: 22, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: 12, fontWeight: 800, color: s.color }}>{s.price}</span>
                        <Ic n="arrow" s={13} c={s.color} sw={2.4} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Animated Telemetry Count-Up Strip */}
                <div
                  className="reveal-block"
                  style={{
                    marginTop: 46,
                    background: "linear-gradient(135deg, rgba(124,58,237,0.14) 0%, rgba(16,185,129,0.08) 100%)",
                    border: "1px solid rgba(168,85,247,0.26)",
                    borderRadius: 24,
                    padding: isMobile ? "24px 16px" : "30px 42px",
                    display: "grid",
                    gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(4, 1fr)",
                    gap: 24,
                  }}
                >
                  <CountUpStat target={5000} suffix="+" label="BMTC Fleet Coverage" />
                  <CountUpStat target={4} suffix=" Lines" label="Purple · Green · Yellow · Pink" />
                  <CountUpStat target={1000} suffix="+" label="Direct & Transfer Routes" />
                  <CountUpStat target={24} suffix="/7" label="RIAR Grounded AI Support" />
                </div>
              </div>
            </section>

            {/* ── VISUAL BENGALURU GALLERY & TRAVEL QUOTES SECTION ────────── */}
            <section id="gallery" style={{ padding: isMobile ? "42px 16px" : "70px 44px", background: "#070a15", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ maxWidth: 1240, margin: "0 auto" }}>
                <div className="reveal-block" style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 32 }}>
                  <div>
                    <span style={{ fontSize: 11, fontWeight: 800, color: "#38bdf8", letterSpacing: "0.14em" }}>THROUGH THE GARDEN CITY</span>
                    <h2 style={{ fontSize: isMobile ? 24 : 34, fontWeight: 900, color: "#ffffff", margin: "6px 0 0", fontFamily: "'Outfit', sans-serif" }}>
                      Moments Across Namma Bengaluru
                    </h2>
                  </div>
                  <button
                    onClick={() => switchView("about")}
                    style={{
                      background: "rgba(56, 189, 248, 0.12)",
                      border: "1px solid rgba(56, 189, 248, 0.4)",
                      borderRadius: 12,
                      padding: "9px 18px",
                      color: "#7dd3fc",
                      fontSize: 12.5,
                      fontWeight: 800,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    Read Full About Story →
                  </button>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3, 1fr)", gap: 18 }}>
                  {[
                    {
                      img: travelMetroImg,
                      badge: "RAPID RAIL",
                      title: "Elevated Metro Skylines",
                      quote: BENGALURU_QUOTES[0].quote,
                      author: BENGALURU_QUOTES[0].author,
                      color: "#a855f7",
                    },
                    {
                      img: travelBmtcImg,
                      badge: "ELECTRIC & VAJRA",
                      title: "Green Avenues & Cubbon Corridor",
                      quote: BENGALURU_QUOTES[1].quote,
                      author: BENGALURU_QUOTES[1].author,
                      color: "#10b981",
                    },
                    {
                      img: travelLandmarksImg,
                      badge: "HERITAGE & BOTANICAL",
                      title: "Vidhana Soudha to Lalbagh",
                      quote: BENGALURU_QUOTES[2].quote,
                      author: BENGALURU_QUOTES[2].author,
                      color: "#ec4899",
                    },
                  ].map((card, i) => (
                    <div
                      key={card.title}
                      onClick={() => handleAuthAction(onSignUpClick)}
                      className="reveal-block showcase-card"
                      style={{
                        transitionDelay: `${i * 80}ms`,
                        background: "rgba(15, 20, 38, 0.85)",
                        border: `1px solid ${card.color}40`,
                        borderRadius: 22,
                        overflow: "hidden",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                      }}
                    >
                      <div style={{ position: "relative", height: 190, overflow: "hidden" }}>
                        <img
                          src={card.img}
                          alt={card.title}
                          className="ken-burns-img"
                          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        />
                        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, transparent 40%, rgba(9,13,26,0.92) 100%)" }} />
                        <span style={{ position: "absolute", top: 12, left: 12, fontSize: 10, fontWeight: 800, color: card.color, background: "rgba(7,9,18,0.86)", padding: "4px 10px", borderRadius: 999, border: `1px solid ${card.color}55` }}>
                          {card.badge}
                        </span>
                        <div style={{ position: "absolute", bottom: 12, left: 16, right: 16, fontSize: 16, fontWeight: 900, color: "#ffffff" }}>
                          {card.title}
                        </div>
                      </div>
                      <div style={{ padding: "16px 18px 20px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                        <p style={{ fontSize: 12.5, color: "#cbd5e1", fontStyle: "italic", lineHeight: 1.55, margin: 0 }}>{card.quote}</p>
                        <div style={{ fontSize: 11, fontWeight: 700, color: card.color, marginTop: 10 }}>— {card.author}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ── PLATFORM CAPABILITIES SECTION ───────────────────────────── */}
            <section id="features" style={{ padding: isMobile ? "46px 16px" : "78px 44px", background: "#070913", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
              <div style={{ maxWidth: 1240, margin: "0 auto" }}>
                <div className="reveal-block" style={{ textAlign: "center", marginBottom: 40 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: "#10b981", letterSpacing: "0.14em" }}>PRODUCT-GRADE FEATURES</span>
                  <h2 style={{ fontSize: isMobile ? 24 : 34, fontWeight: 900, color: "#ffffff", margin: "8px 0 0", fontFamily: "'Outfit', sans-serif" }}>
                    Why Choose BengaluruGo?
                  </h2>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(5, 1fr)", gap: 16 }}>
                  {capabilities.map((f, idx) => (
                    <div
                      key={f.title}
                      className="reveal-block showcase-card"
                      style={{
                        transitionDelay: `${idx * 65}ms`,
                        background: "rgba(15, 20, 38, 0.72)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: 20,
                        padding: "22px 18px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                      }}
                    >
                      <div style={{ width: 42, height: 42, borderRadius: 12, background: `${f.color}1e`, border: `1px solid ${f.color}40`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Ic n={f.icon} s={18} c={f.color} sw={2.2} />
                      </div>
                      <div style={{ fontSize: 14.5, fontWeight: 800, color: "#ffffff" }}>{f.title}</div>
                      <div style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.55 }}>{f.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ── ABOUT PREVIEW BANNER (TRANSITIONS TO DEDICATED ABOUT PAGE) */}
            <section id="about" style={{ padding: isMobile ? "42px 16px" : "72px 44px", background: "#090c18", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
              <div
                className="reveal-block"
                style={{
                  maxWidth: 1240,
                  margin: "0 auto",
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "1.15fr 1fr",
                  gap: 24,
                }}
              >
                <div
                  style={{
                    background: "rgba(17, 23, 44, 0.85)",
                    border: "1px solid rgba(168,85,247,0.3)",
                    borderRadius: 26,
                    padding: isMobile ? "24px 20px" : "38px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#d8b4fe", letterSpacing: "0.12em", marginBottom: 8 }}>ABOUT BENGALURUGO</div>
                    <h2 style={{ fontSize: isMobile ? 22 : 28, fontWeight: 900, color: "#ffffff", margin: "0 0 12px", fontFamily: "'Outfit', sans-serif" }}>
                      Connecting Every Neighbourhood, One Smart Transfer at a Time.
                    </h2>
                    <p style={{ fontSize: 14, color: "#94a3b8", lineHeight: 1.65 }}>
                      From frequency-ranked BMTC transfer routing to honest Ola/Uber/Namma Yatri/Rapido economics, explore our architecture, Pink Line tracking coverage, and startup vision.
                    </p>
                  </div>
                  <div style={{ marginTop: 26, display: "flex", gap: 12, flexWrap: "wrap" }}>
                    <button
                      onClick={() => switchView("about")}
                      className="shimmer-cta"
                      style={{
                        background: "linear-gradient(135deg, #7c3aed, #ec4899)",
                        border: "none",
                        borderRadius: 12,
                        padding: "11px 20px",
                        color: "#ffffff",
                        fontWeight: 800,
                        fontSize: 13,
                        cursor: "pointer",
                        fontFamily: "inherit",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      Open Interactive About Page <Ic n="arrow" s={13} c="#ffffff" sw={2.4} />
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    background: "linear-gradient(135deg, #5b21b6 0%, #be185d 100%)",
                    borderRadius: 26,
                    padding: isMobile ? "24px 20px" : "38px",
                    position: "relative",
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    boxShadow: "0 20px 50px rgba(124,58,237,0.3)",
                  }}
                >
                  <div style={{ position: "relative", zIndex: 2, maxWidth: "75%" }}>
                    <h3 style={{ fontSize: isMobile ? 20 : 24, fontWeight: 900, color: "#ffffff", margin: "0 0 10px" }}>
                      Ready to Experience It Live?
                    </h3>
                    <p style={{ fontSize: 13.5, color: "rgba(255,255,255,0.9)", lineHeight: 1.6 }}>
                      Plan real Bengaluru routes, watch live buses move on the map, test the 4-company simulator, and chat with our zero-hallucination AI.
                    </p>
                  </div>
                  <button
                    onClick={() => handleAuthAction(onSignUpClick)}
                    style={{
                      marginTop: 24,
                      alignSelf: "flex-start",
                      background: "#ffffff",
                      color: "#4c1d95",
                      border: "none",
                      borderRadius: 12,
                      padding: "11px 20px",
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                      fontFamily: "inherit",
                      position: "relative",
                      zIndex: 2,
                    }}
                  >
                    Create Free Account →
                  </button>
                  <img
                    src={travelLandmarksImg}
                    alt="Bengaluru"
                    style={{
                      position: "absolute",
                      right: -20,
                      bottom: -20,
                      width: "55%",
                      height: "85%",
                      objectFit: "cover",
                      opacity: 0.3,
                      borderRadius: 20,
                      pointerEvents: "none",
                    }}
                  />
                </div>
              </div>
            </section>
          </div>
        ) : (
          /* ── DEDICATED INTERACTIVE ABOUT PAGE ─────────────────────────── */
          <div key="view-about" className="page-stage-enter" style={{ padding: isMobile ? "32px 16px 60px" : "56px 44px 80px" }}>
            <div style={{ maxWidth: 1200, margin: "0 auto" }}>
              {/* Back breadcrumb & Hero */}
              <div style={{ marginBottom: 34 }}>
                <button
                  onClick={() => switchView("home", "home")}
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: 999,
                    padding: "7px 14px",
                    color: "#e2e8f0",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 20,
                    fontFamily: "inherit",
                  }}
                >
                  <Ic n="arrow" s={12} c="#a855f7" sw={2.4} style={{ transform: "rotate(180deg)" }} /> Back to Home
                </button>

                <div className="hero-stagger-1">
                  <span style={{ fontSize: 11, fontWeight: 800, color: "#ec4899", letterSpacing: "0.14em" }}>ABOUT BENGALURUGO · CAPSTONE TO MOBILITY STARTUP</span>
                  <h1
                    style={{
                      fontSize: isMobile ? 30 : 48,
                      fontWeight: 900,
                      color: "#ffffff",
                      margin: "10px 0 14px",
                      lineHeight: 1.12,
                      fontFamily: "'Outfit', sans-serif",
                      letterSpacing: "-0.03em",
                    }}
                  >
                    Reimagining Urban Transit <span className="animated-gradient-text">Through Honest Data.</span>
                  </h1>
                  <p style={{ fontSize: isMobile ? 14 : 16.5, color: "#94a3b8", maxWidth: 760, lineHeight: 1.65 }}>
                    BengaluruGo combines full GTFS bus graph routing, 4 Namma Metro corridors, live bus tracking, official cab/auto tariff models, and grounded AI conversation so commuters and mobility partners see the complete truth of every trip.
                  </p>
                </div>
              </div>

              {/* Interactive Story Chapter Selector + Animated Spotlight */}
              <div
                className="hero-stagger-2"
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "0.95fr 1.35fr",
                  gap: 20,
                  marginBottom: 42,
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {ABOUT_CHAPTERS.map((ch) => {
                    const isActive = ch.id === activeChapter;
                    return (
                      <button
                        key={ch.id}
                        onClick={() => setActiveChapter(ch.id)}
                        style={{
                          textAlign: "left",
                          padding: "16px 18px",
                          borderRadius: 18,
                          background: isActive ? "rgba(17, 24, 48, 0.96)" : "rgba(13, 18, 36, 0.6)",
                          border: `1.5px solid ${isActive ? ch.color : "rgba(255,255,255,0.07)"}`,
                          boxShadow: isActive ? `0 12px 30px ${ch.color}25` : "none",
                          cursor: "pointer",
                          transition: "all 0.25s cubic-bezier(0.22,1,0.36,1)",
                          transform: isActive && !isMobile ? "translateX(6px)" : "none",
                          fontFamily: "inherit",
                        }}
                      >
                        <div style={{ fontSize: 10, fontWeight: 800, color: ch.color, letterSpacing: "0.1em" }}>
                          {ch.step} · {ch.tag}
                        </div>
                        <div style={{ fontSize: 14.5, fontWeight: 800, color: "#ffffff", marginTop: 4 }}>{ch.title}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Animated Chapter Spotlight Card */}
                <div
                  key={chapter.id}
                  style={{
                    background: "rgba(16, 22, 44, 0.92)",
                    border: `1.5px solid ${chapter.color}55`,
                    borderRadius: 24,
                    padding: isMobile ? "24px 20px" : "34px",
                    boxShadow: `0 20px 55px ${chapter.color}1e`,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    animation: "scaleInSpring 0.38s cubic-bezier(0.22,1,0.36,1)",
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "inline-block",
                        padding: "4px 12px",
                        borderRadius: 999,
                        background: `${chapter.color}22`,
                        color: chapter.color,
                        fontSize: 10.5,
                        fontWeight: 800,
                        letterSpacing: "0.08em",
                        marginBottom: 14,
                      }}
                    >
                      CHAPTER {chapter.step} · {chapter.tag}
                    </div>
                    <h2 style={{ fontSize: isMobile ? 21 : 26, fontWeight: 900, color: "#ffffff", margin: "0 0 12px", fontFamily: "'Outfit', sans-serif" }}>
                      {chapter.headline}
                    </h2>
                    <p style={{ fontSize: 14.5, color: "#cbd5e1", lineHeight: 1.7 }}>{chapter.body}</p>

                    <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3, 1fr)", gap: 10, marginTop: 22 }}>
                      {chapter.highlights.map((hl) => (
                        <div
                          key={hl}
                          style={{
                            background: "rgba(255,255,255,0.04)",
                            border: "1px solid rgba(255,255,255,0.09)",
                            borderRadius: 12,
                            padding: "10px 12px",
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: "#f8fafc",
                          }}
                        >
                          ✓ {hl}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Metro Network Coverage Explorer */}
              <div
                className="reveal-block"
                style={{
                  background: "rgba(13, 18, 36, 0.85)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 24,
                  padding: isMobile ? "22px 18px" : "32px",
                  marginBottom: 36,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 14, marginBottom: 22 }}>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#ec4899", letterSpacing: "0.1em" }}>LIVE NETWORK TOPOLOGY</div>
                    <h3 style={{ fontSize: 20, fontWeight: 900, color: "#ffffff", margin: "4px 0 0" }}>
                      Namma Metro Lines & Bidirectional Coverage
                    </h3>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {Object.keys(metroLinesInfo).map((ln) => {
                      const info = metroLinesInfo[ln];
                      const active = selectedLine === ln;
                      return (
                        <button
                          key={ln}
                          onClick={() => setSelectedLine(ln)}
                          style={{
                            padding: "7px 14px",
                            borderRadius: 999,
                            border: `1.5px solid ${active ? info.color : "rgba(255,255,255,0.12)"}`,
                            background: active ? `${info.color}28` : "rgba(255,255,255,0.04)",
                            color: active ? "#ffffff" : "#94a3b8",
                            fontSize: 12,
                            fontWeight: 800,
                            cursor: "pointer",
                            fontFamily: "inherit",
                            transition: "all 0.2s",
                          }}
                        >
                          ● {info.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  key={selectedLine}
                  style={{
                    background: "rgba(9, 13, 28, 0.85)",
                    border: `1px solid ${activeMetroObj.color}66`,
                    borderRadius: 18,
                    padding: 20,
                    animation: "slideUpSpring 0.35s ease",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
                    <div>
                      <div style={{ fontSize: 17, fontWeight: 900, color: activeMetroObj.color }}>{activeMetroObj.name}</div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: "#f8fafc", marginTop: 4 }}>{activeMetroObj.terminals}</div>
                    </div>
                    <div style={{ textAlign: isMobile ? "left" : "right" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#6ee7b7" }}>{activeMetroObj.status}</div>
                      <div style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 3 }}>Inbound & Outbound · {activeMetroObj.headway}</div>
                    </div>
                  </div>

                  {selectedLine === "Pink" && (
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                      {PINK_STATIONS.map((st, idx) => (
                        <div key={st} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ padding: "5px 11px", borderRadius: 999, background: "rgba(236,72,153,0.16)", border: "1px solid rgba(236,72,153,0.45)", fontSize: 11.5, fontWeight: 700, color: "#fbcfe8" }}>
                            {st}
                          </span>
                          {idx < PINK_STATIONS.length - 1 && <span style={{ color: "#ec4899", fontWeight: 900 }}>↔</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Bengaluru Architectural Quote & Visual Banner inside About Page */}
              <div
                className="reveal-block"
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "1.1fr 1fr",
                  gap: 18,
                  marginBottom: 32,
                }}
              >
                <div style={{ position: "relative", borderRadius: 22, overflow: "hidden", minHeight: 220, border: "1px solid rgba(16,185,129,0.38)" }}>
                  <img src={travelBmtcImg} alt="BMTC Cubbon Park Boulevard" className="ken-burns-img" style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", inset: 0 }} />
                  <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(7,9,18,0.12) 0%, rgba(7,9,18,0.92) 100%)" }} />
                  <div style={{ position: "relative", zIndex: 2, padding: 22, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", boxSizing: "border-box" }}>
                    <span style={{ fontSize: 10, fontWeight: 800, color: "#6ee7b7", letterSpacing: "0.1em" }}>DESIGNED FOR CLARITY</span>
                    <div style={{ fontSize: 18, fontWeight: 900, color: "#ffffff", marginTop: 4 }}>Zero Clutter, Zero Hallucination</div>
                    <p style={{ fontSize: 12.5, color: "#cbd5e1", marginTop: 4, marginBottom: 0 }}>
                      Dedicated page buttons separate Route Maps, Timetables, Mode Comparisons, Simulation Studio & Rider Guides cleanly.
                    </p>
                  </div>
                </div>

                <div style={{ background: "rgba(15, 21, 40, 0.85)", border: "1px solid rgba(168,85,247,0.32)", borderRadius: 22, padding: 24, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, color: "#f59e0b", letterSpacing: "0.08em", marginBottom: 10 }}>✦ CIVIC MOBILITY QUOTE</span>
                  <p style={{ fontSize: 16, fontWeight: 700, color: "#ffffff", fontStyle: "italic", lineHeight: 1.55, margin: 0 }}>
                    {BENGALURU_QUOTES[3].quote}
                  </p>
                  <div style={{ fontSize: 12, color: "#d8b4fe", fontWeight: 700, marginTop: 12 }}>— {BENGALURU_QUOTES[3].author}</div>
                </div>
              </div>

              {/* Bottom CTA Banner */}
              <div
                style={{
                  background: "linear-gradient(135deg, rgba(124,58,237,0.28), rgba(236,72,153,0.22))",
                  border: "1px solid rgba(168,85,247,0.45)",
                  borderRadius: 24,
                  padding: isMobile ? "24px 18px" : "34px 40px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 20,
                }}
              >
                <div>
                  <h3 style={{ fontSize: isMobile ? 19 : 24, fontWeight: 900, color: "#ffffff", margin: 0 }}>
                    Experience Real-Time Bengaluru Navigation
                  </h3>
                  <p style={{ fontSize: 13.5, color: "#cbd5e1", marginTop: 6 }}>
                    Sign in to compare routes, launch live GPS turn-by-turn navigation, and explore the Partner Simulator.
                  </p>
                </div>
                <div style={{ display: "flex", gap: 12 }}>
                  <button
                    onClick={() => handleAuthAction(onLoginClick)}
                    style={{
                      background: "rgba(255,255,255,0.1)",
                      border: "1px solid rgba(255,255,255,0.22)",
                      borderRadius: 12,
                      padding: "11px 20px",
                      color: "#ffffff",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => handleAuthAction(onSignUpClick)}
                    className="shimmer-cta"
                    style={{
                      background: "linear-gradient(135deg, #7c3aed, #ec4899)",
                      border: "none",
                      borderRadius: 12,
                      padding: "11px 22px",
                      color: "#ffffff",
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    Get Started Free →
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Cosmic Footer */}
      <footer
        style={{
          background: "#050710",
          color: "#64748b",
          padding: isMobile ? "32px 16px" : "40px 44px 28px",
          borderTop: "1px solid rgba(255,255,255,0.06)",
          position: "relative",
          zIndex: 1,
        }}
      >
        <div style={{ maxWidth: 1240, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: "linear-gradient(135deg, #7c3aed, #ec4899)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Ic n="bus" s={16} c="white" sw={2.2} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 13.5, color: "#ffffff" }}>BengaluruGo</div>
              <div style={{ fontSize: 10.5, color: "#64748b" }}>Smart Unified Transit Navigator</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 20, fontSize: 12, fontWeight: 600 }}>
            <button onClick={() => switchView("home", "home")} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontFamily: "inherit" }}>Home</button>
            <button onClick={() => switchView("home", "services")} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontFamily: "inherit" }}>Modes</button>
            <button onClick={() => switchView("about")} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontFamily: "inherit" }}>About</button>
          </div>
          <div style={{ fontSize: 11.5, color: "#475569", fontWeight: 600 }}>
            © {new Date().getFullYear()} BengaluruGo · Built for Namma Bengaluru
          </div>
        </div>
      </footer>
    </div>
  );
}
