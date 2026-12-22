import { useMemo, useState } from "react";
import { formatPlaceName } from "../utils/placeFormat";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MODE_META = {
  bmtc: { label: "BMTC Bus", emoji: "🚌", color: "#f97316" },
  metro: { label: "Metro", emoji: "🚇", color: "#8b5cf6" },
  cab: { label: "Cab / Auto", emoji: "🚕", color: "#f59e0b" },
  car: { label: "Own Vehicle", emoji: "🚘", color: "#10b981" },
  multimodal: { label: "Multimodal", emoji: "🔀", color: "#ec4899" },
  walk: { label: "Walk", emoji: "🚶", color: "#06b6d4" },
  search: { label: "Planned", emoji: "🧭", color: "#64748b" },
  note: { label: "Note", emoji: "📝", color: "#a855f7" },
};

function toIsoDateLocal(d) {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${yr}-${mo}-${day}`;
}

function formatReadableDate(isoStr) {
  if (!isoStr) return "";
  const [y, m, d] = isoStr.split("-").map(Number);
  if (!y || !m || !d) return isoStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Interactive Journey Calendar: inspect rides taken on any past/current date and
 * attach future ride notes/reminders to any date.
 */
export default function RideCalendarView({
  calendarData,
  loading = false,
  prefillDate = "",
  currentSrc = "",
  currentDst = "",
  currentMode = "bmtc",
  onCreateReminder,
  onToggleReminderDone,
  onDeleteReminder,
  onPlanRoute,
  onBack,
  themeColors: C,
  isMobile = false,
}) {
  const todayIso = useMemo(() => toIsoDateLocal(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(prefillDate || todayIso);
  const [viewMonth, setViewMonth] = useState(() => {
    const base = prefillDate || todayIso;
    const [y, m] = base.split("-").map(Number);
    return { year: y || new Date().getFullYear(), month: (m || new Date().getMonth() + 1) - 1 };
  });

  // Reminder creation form state
  const [noteText, setNoteText] = useState("");
  const [rideTime, setRideTime] = useState("08:30");
  const [fromStop, setFromStop] = useState(currentSrc ? formatPlaceName(currentSrc, "") : "");
  const [toStop, setToStop] = useState(currentDst ? formatPlaceName(currentDst, "") : "");
  const [rideMode, setRideMode] = useState(currentMode || "bmtc");
  const [savingNote, setSavingNote] = useState(false);

  const journeysByDate = useMemo(() => {
    const map = {};
    for (const j of calendarData?.journeys || []) {
      const k = j.iso_date || todayIso;
      if (!map[k]) map[k] = [];
      map[k].push(j);
    }
    return map;
  }, [calendarData, todayIso]);

  const remindersByDate = useMemo(() => {
    const map = {};
    for (const r of calendarData?.reminders || []) {
      const k = r.ride_date || todayIso;
      if (!map[k]) map[k] = [];
      map[k].push(r);
    }
    return map;
  }, [calendarData, todayIso]);

  const calendarCells = useMemo(() => {
    const first = new Date(viewMonth.year, viewMonth.month, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dt = new Date(viewMonth.year, viewMonth.month, day);
      cells.push({
        day,
        iso: toIsoDateLocal(dt),
      });
    }
    return cells;
  }, [viewMonth]);

  const monthTitle = useMemo(() => {
    return new Date(viewMonth.year, viewMonth.month, 1).toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
  }, [viewMonth]);

  const selectedJourneys = journeysByDate[selectedDate] || [];
  const selectedReminders = remindersByDate[selectedDate] || [];
  const dueReminders = calendarData?.due_reminders || [];

  const shiftMonth = (delta) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewMonth({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDate(toIsoDateLocal(now));
  };

  const handleSubmitNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim() || savingNote) return;
    setSavingNote(true);
    try {
      await onCreateReminder?.({
        ride_date: selectedDate,
        ride_time: rideTime || "",
        from_stop: fromStop.trim(),
        to_stop: toStop.trim(),
        mode: rideMode,
        note: noteText.trim(),
      });
      setNoteText("");
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", width: "100%", paddingBottom: 44 }}>
      {/* Header Row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {onBack && (
            <button
              onClick={onBack}
              style={{
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 10,
                padding: "8px 14px",
                fontSize: 12,
                fontWeight: 700,
                color: C.text,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              ← Back
            </button>
          )}
          <div>
            <div style={{ fontSize: isMobile ? 18 : 22, fontWeight: 900, color: C.text, letterSpacing: "-0.02em" }}>
              📅 Journey Calendar & Ride Reminders
            </div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
              Click any date to inspect GPS-completed rides taken that day or schedule future ride notes & reminders
            </div>
          </div>
        </div>

        <button
          onClick={jumpToToday}
          style={{
            background: "linear-gradient(135deg, #7c3aed, #6d28d9)",
            color: "#ffffff",
            border: "none",
            borderRadius: 10,
            padding: "8px 14px",
            fontSize: 12,
            fontWeight: 800,
            cursor: "pointer",
            boxShadow: "0 4px 14px rgba(124, 58, 237, 0.35)",
            fontFamily: "inherit",
          }}
        >
          📍 Jump to Today
        </button>
      </div>

      {/* Upcoming / Due Reminders Alert Banner */}
      {dueReminders.length > 0 && (
        <div
          className="journey-glow-card journey-aurora-banner"
          style={{
            borderRadius: 18,
            padding: "13px 16px",
            marginBottom: 16,
            background: "linear-gradient(135deg, rgba(245, 158, 11, 0.14), rgba(124, 58, 237, 0.14))",
            border: "1.5px solid rgba(245, 158, 11, 0.45)",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, fontWeight: 900, color: "#f59e0b", letterSpacing: "0.04em" }}>
              🔔 UPCOMING SCHEDULED RIDE REMINDERS ({dueReminders.length})
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {dueReminders.map((rem) => {
              const isToday = rem.ride_date === todayIso;
              return (
                <div
                  key={`due-${rem.id}`}
                  style={{
                    flex: "1 1 260px",
                    borderRadius: 12,
                    padding: "9px 12px",
                    background: C.card,
                    border: `1px solid ${isToday ? "rgba(245, 158, 11, 0.5)" : C.border}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 900, color: isToday ? "#f59e0b" : "#a855f7" }}>
                      {isToday ? "TODAY" : "TOMORROW"} {rem.ride_time ? `· ${rem.ride_time}` : ""}
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: C.text, marginTop: 1 }}>
                      {rem.note}
                    </div>
                    {(rem.from_stop || rem.to_stop) && (
                      <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                        {formatPlaceName(rem.from_stop, "Origin")} → {formatPlaceName(rem.to_stop, "Destination")}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
                    {rem.from_stop && rem.to_stop && (
                      <button
                        onClick={() => onPlanRoute?.(rem.from_stop, rem.to_stop, rem.mode)}
                        style={{
                          background: "#7c3aed",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: 8,
                          padding: "5px 9px",
                          fontSize: 10.5,
                          fontWeight: 800,
                          cursor: "pointer",
                          fontFamily: "inherit",
                        }}
                      >
                        Go →
                      </button>
                    )}
                    <button
                      onClick={() => onToggleReminderDone?.(rem.id, true)}
                      style={{
                        background: "rgba(16, 185, 129, 0.16)",
                        color: "#10b981",
                        border: "1px solid rgba(16, 185, 129, 0.35)",
                        borderRadius: 8,
                        padding: "5px 8px",
                        fontSize: 10.5,
                        fontWeight: 800,
                        cursor: "pointer",
                        fontFamily: "inherit",
                      }}
                    >
                      ✓
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Two-Column Calendar + Day Inspector Layout */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1.35fr) minmax(330px, 1fr)",
          gap: 18,
          alignItems: "start",
        }}
      >
        {/* LEFT: Monthly Calendar Grid */}
        <div
          className="journey-glow-card"
          style={{
            background: C.card,
            borderRadius: 22,
            padding: isMobile ? 14 : 20,
            border: `1.5px solid ${C.border}`,
            boxShadow: "0 12px 32px rgba(0,0,0,0.06)",
          }}
        >
          {/* Month Controls */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <button
              onClick={() => shiftMonth(-1)}
              style={{
                background: C.surface,
                border: `1px solid ${C.border2}`,
                borderRadius: 10,
                padding: "6px 12px",
                color: C.text,
                fontWeight: 800,
                fontSize: 12,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              ‹ Prev
            </button>
            <div style={{ fontSize: 16, fontWeight: 900, color: C.text }}>{monthTitle}</div>
            <button
              onClick={() => shiftMonth(1)}
              style={{
                background: C.surface,
                border: `1px solid ${C.border2}`,
                borderRadius: 10,
                padding: "6px 12px",
                color: C.text,
                fontWeight: 800,
                fontSize: 12,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Next ›
            </button>
          </div>

          {/* Weekday Labels */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginBottom: 6 }}>
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                style={{
                  textAlign: "center",
                  fontSize: 10.5,
                  fontWeight: 800,
                  color: C.muted,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  paddingBottom: 4,
                }}
              >
                {w}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
            {calendarCells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} style={{ minHeight: isMobile ? 54 : 74 }} />;
              const dayJourneys = journeysByDate[cell.iso] || [];
              const dayReminders = remindersByDate[cell.iso] || [];
              const activeReminders = dayReminders.filter((r) => !r.completed);
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;

              return (
                <button
                  key={cell.iso}
                  onClick={() => setSelectedDate(cell.iso)}
                  style={{
                    minHeight: isMobile ? 56 : 76,
                    borderRadius: 14,
                    padding: isMobile ? "6px 4px" : "8px 8px",
                    background: isSelected
                      ? "linear-gradient(135deg, rgba(124, 58, 237, 0.22), rgba(236, 72, 153, 0.14))"
                      : isToday
                        ? "rgba(16, 185, 129, 0.08)"
                        : C.surface,
                    border: isSelected
                      ? "2px solid #8b5cf6"
                      : isToday
                        ? "1.5px solid rgba(16, 185, 129, 0.55)"
                        : `1px solid ${C.border}`,
                    boxShadow: isSelected ? "0 0 18px rgba(139, 92, 246, 0.25)" : "none",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    textAlign: "left",
                    fontFamily: "inherit",
                    transition: "all 0.15s ease",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                    <span
                      style={{
                        fontSize: isMobile ? 12 : 13,
                        fontWeight: isSelected || isToday ? 900 : 700,
                        color: isSelected ? "#c4b5fd" : isToday ? "#10b981" : C.text,
                      }}
                    >
                      {cell.day}
                    </span>
                    {isToday && (
                      <span style={{ fontSize: 8.5, fontWeight: 900, color: "#10b981", letterSpacing: "0.03em" }}>
                        TODAY
                      </span>
                    )}
                  </div>

                  {/* Badges for Journeys & Reminders */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 3, width: "100%" }}>
                    {dayJourneys.length > 0 && (
                      <span
                        style={{
                          fontSize: isMobile ? 8.5 : 9.5,
                          fontWeight: 800,
                          color: "#10b981",
                          background: "rgba(16, 185, 129, 0.15)",
                          borderRadius: 6,
                          padding: "1px 5px",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          maxWidth: "100%",
                        }}
                      >
                        🚌 {dayJourneys.length} {isMobile ? "" : dayJourneys.length === 1 ? "ride" : "rides"}
                      </span>
                    )}
                    {dayReminders.length > 0 && (
                      <span
                        style={{
                          fontSize: isMobile ? 8.5 : 9.5,
                          fontWeight: 800,
                          color: activeReminders.length > 0 ? "#f59e0b" : C.muted,
                          background: activeReminders.length > 0 ? "rgba(245, 158, 11, 0.16)" : C.card,
                          borderRadius: 6,
                          padding: "1px 5px",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          maxWidth: "100%",
                        }}
                      >
                        🔔 {dayReminders.length} {isMobile ? "" : dayReminders.length === 1 ? "note" : "notes"}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div style={{ display: "flex", gap: 14, marginTop: 14, flexWrap: "wrap", fontSize: 11, color: C.muted, fontWeight: 700 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 9, height: 9, borderRadius: 3, background: "#10b981" }} />
              Completed Journeys (GPS Verified)
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 9, height: 9, borderRadius: 3, background: "#f59e0b" }} />
              Future Ride Notes / Reminders
            </span>
          </div>
        </div>

        {/* RIGHT: Selected Day Inspector + Note Form */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {/* Day Details Card */}
          <div
            className="journey-glow-card"
            style={{
              background: C.card,
              borderRadius: 22,
              padding: isMobile ? 14 : 18,
              border: `1.5px solid ${C.border}`,
            }}
          >
            <div style={{ fontSize: 10.5, fontWeight: 900, color: "#a855f7", letterSpacing: "0.06em", textTransform: "uppercase" }}>
              SELECTED DATE
            </div>
            <div style={{ fontSize: 16.5, fontWeight: 900, color: C.text, marginTop: 2, marginBottom: 14 }}>
              {formatReadableDate(selectedDate)}
            </div>

            {loading ? (
              <div style={{ fontSize: 12, color: C.muted, padding: "12px 0" }}>Syncing calendar rides…</div>
            ) : (
              <>
                {/* 1. Completed Journeys on Selected Day (GPS Verified Only) */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 900, color: "#10b981", letterSpacing: "0.04em", marginBottom: 8 }}>
                    ✅ COMPLETED JOURNEYS ({selectedJourneys.length})
                  </div>
                  {selectedJourneys.length === 0 ? (
                    <div
                      style={{
                        borderRadius: 12,
                        padding: "10px 12px",
                        background: C.surface,
                        border: `1px dashed ${C.border}`,
                        fontSize: 11.5,
                        color: C.muted,
                      }}
                    >
                      No GPS-completed journeys on this date. Start live navigation on a planned route from origin to destination to record a completed ride!
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {selectedJourneys.map((j) => {
                        const meta = MODE_META[j.mode] || MODE_META.search;
                        const cleanFrom = formatPlaceName(j.from_stop, "Origin");
                        const cleanTo = formatPlaceName(j.to_stop, "Destination");
                        return (
                          <div
                            key={`j-${j.id}`}
                            style={{
                              borderRadius: 13,
                              padding: "10px 12px",
                              background: C.surface,
                              border: `1px solid ${meta.color}40`,
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 900,
                                    color: meta.color,
                                    background: `${meta.color}18`,
                                    padding: "2px 8px",
                                    borderRadius: 999,
                                  }}
                                >
                                  {meta.emoji} {j.custom_name || meta.label}
                                </span>
                                <span
                                  style={{
                                    fontSize: 9.5,
                                    fontWeight: 800,
                                    color: "#10b981",
                                    background: "rgba(16, 185, 129, 0.14)",
                                    padding: "2px 6px",
                                    borderRadius: 999,
                                  }}
                                >
                                  🛰️ GPS Verified
                                </span>
                              </div>
                              <span style={{ fontSize: 11, fontWeight: 800, color: C.muted }}>
                                {j.cost >= 0 ? `₹${j.cost}` : ""}{j.duration > 0 ? ` · ${j.duration} min` : ""}
                              </span>
                            </div>
                            <div style={{ fontSize: 12.5, fontWeight: 800, color: C.text }}>
                              {cleanFrom} → {cleanTo}
                            </div>
                            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                              <button
                                onClick={() => onPlanRoute?.(j.from_stop, j.to_stop, j.mode)}
                                style={{
                                  background: "none",
                                  border: `1px solid ${C.border2}`,
                                  borderRadius: 7,
                                  padding: "3px 9px",
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  color: "#a855f7",
                                  cursor: "pointer",
                                  fontFamily: "inherit",
                                }}
                              >
                                Repeat Ride →
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Scheduled Ride Notes & Reminders on Selected Day */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 900, color: "#f59e0b", letterSpacing: "0.04em", marginBottom: 8 }}>
                    🔔 FUTURE RIDE NOTES & REMINDERS ({selectedReminders.length})
                  </div>
                  {selectedReminders.length === 0 ? (
                    <div
                      style={{
                        borderRadius: 12,
                        padding: "10px 12px",
                        background: C.surface,
                        border: `1px dashed ${C.border}`,
                        fontSize: 11.5,
                        color: C.muted,
                      }}
                    >
                      No ride notes set for this date yet. Add one below!
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {selectedReminders.map((rem) => {
                        const meta = MODE_META[rem.mode] || MODE_META.note;
                        return (
                          <div
                            key={`r-${rem.id}`}
                            style={{
                              borderRadius: 13,
                              padding: "10px 12px",
                              background: rem.completed ? C.surface : "rgba(245, 158, 11, 0.08)",
                              border: `1px solid ${rem.completed ? C.border : "rgba(245, 158, 11, 0.45)"}`,
                              opacity: rem.completed ? 0.72 : 1,
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                              <span style={{ fontSize: 10.5, fontWeight: 800, color: meta.color }}>
                                {meta.emoji} {meta.label}{rem.ride_time ? ` · ⏰ ${rem.ride_time}` : ""}
                              </span>
                              {rem.completed && (
                                <span style={{ fontSize: 10, fontWeight: 800, color: "#10b981" }}>✓ Completed</span>
                              )}
                            </div>
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 800,
                                color: C.text,
                                textDecoration: rem.completed ? "line-through" : "none",
                              }}
                            >
                              {rem.note}
                            </div>
                            {(rem.from_stop || rem.to_stop) && (
                              <div style={{ fontSize: 11, color: C.muted }}>
                                📍 {formatPlaceName(rem.from_stop, "Origin")} → {formatPlaceName(rem.to_stop, "Destination")}
                              </div>
                            )}
                            <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap", paddingTop: 2 }}>
                              {rem.from_stop && rem.to_stop && (
                                <button
                                  onClick={() => onPlanRoute?.(rem.from_stop, rem.to_stop, rem.mode)}
                                  style={{
                                    background: "#7c3aed",
                                    color: "#ffffff",
                                    border: "none",
                                    borderRadius: 7,
                                    padding: "4px 9px",
                                    fontSize: 10.5,
                                    fontWeight: 800,
                                    cursor: "pointer",
                                    fontFamily: "inherit",
                                  }}
                                >
                                  Plan Now →
                                </button>
                              )}
                              <button
                                onClick={() => onToggleReminderDone?.(rem.id, !rem.completed)}
                                style={{
                                  background: C.card,
                                  color: rem.completed ? C.muted : "#10b981",
                                  border: `1px solid ${C.border2}`,
                                  borderRadius: 7,
                                  padding: "4px 9px",
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  cursor: "pointer",
                                  fontFamily: "inherit",
                                }}
                              >
                                {rem.completed ? "Reopen" : "✓ Done"}
                              </button>
                              <button
                                onClick={() => onDeleteReminder?.(rem.id)}
                                style={{
                                  background: "rgba(239, 68, 68, 0.12)",
                                  color: "#ef4444",
                                  border: "none",
                                  borderRadius: 7,
                                  padding: "4px 9px",
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  cursor: "pointer",
                                  fontFamily: "inherit",
                                }}
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Add Note Form for Selected Date */}
          <form
            onSubmit={handleSubmitNote}
            className="journey-glow-card"
            style={{
              background: C.card,
              borderRadius: 22,
              padding: isMobile ? 14 : 18,
              border: "1.5px solid rgba(124, 58, 237, 0.35)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontSize: 13.5, fontWeight: 900, color: C.text }}>
                📝 Add Future Ride Note ({selectedDate})
              </div>
              {currentSrc && currentDst && (
                <button
                  type="button"
                  onClick={() => {
                    setFromStop(formatPlaceName(currentSrc, ""));
                    setToStop(formatPlaceName(currentDst, ""));
                    if (currentMode) setRideMode(currentMode);
                  }}
                  style={{
                    background: "rgba(124, 58, 237, 0.14)",
                    color: "#c084fc",
                    border: "1px solid rgba(168, 85, 247, 0.4)",
                    borderRadius: 8,
                    padding: "3px 8px",
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  Use Active Route
                </button>
              )}
            </div>

            <textarea
              required
              rows={2}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="e.g., Catch 8:30 AM Vajra bus to Tech Park / Exam commute reminder"
              style={{
                width: "100%",
                boxSizing: "border-box",
                borderRadius: 10,
                padding: "9px 11px",
                background: C.surface,
                border: `1px solid ${C.border2}`,
                color: C.text,
                fontSize: 12.5,
                fontFamily: "inherit",
                resize: "vertical",
              }}
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, marginBottom: 4 }}>REMINDER TIME</div>
                <input
                  type="time"
                  value={rideTime}
                  onChange={(e) => setRideTime(e.target.value)}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    borderRadius: 9,
                    padding: "7px 9px",
                    background: C.surface,
                    border: `1px solid ${C.border2}`,
                    color: C.text,
                    fontSize: 12,
                    fontFamily: "inherit",
                  }}
                />
              </div>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, marginBottom: 4 }}>PREFERRED MODE</div>
                <select
                  value={rideMode}
                  onChange={(e) => setRideMode(e.target.value)}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    borderRadius: 9,
                    padding: "7px 9px",
                    background: C.surface,
                    border: `1px solid ${C.border2}`,
                    color: C.text,
                    fontSize: 12,
                    fontFamily: "inherit",
                  }}
                >
                  <option value="bmtc">🚌 BMTC Bus</option>
                  <option value="metro">🚇 Namma Metro</option>
                  <option value="cab">🚕 Cab / Auto</option>
                  <option value="car">🚘 Own Vehicle</option>
                  <option value="multimodal">🔀 Multimodal</option>
                  <option value="walk">🚶 Walk</option>
                  <option value="note">📝 General Note</option>
                </select>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input
                type="text"
                value={fromStop}
                onChange={(e) => setFromStop(e.target.value)}
                placeholder="From stop (optional)"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  borderRadius: 9,
                  padding: "7px 9px",
                  background: C.surface,
                  border: `1px solid ${C.border2}`,
                  color: C.text,
                  fontSize: 12,
                  fontFamily: "inherit",
                }}
              />
              <input
                type="text"
                value={toStop}
                onChange={(e) => setToStop(e.target.value)}
                placeholder="To stop (optional)"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  borderRadius: 9,
                  padding: "7px 9px",
                  background: C.surface,
                  border: `1px solid ${C.border2}`,
                  color: C.text,
                  fontSize: 12,
                  fontFamily: "inherit",
                }}
              />
            </div>

            <button
              type="submit"
              disabled={savingNote || !noteText.trim()}
              style={{
                background: "linear-gradient(135deg, #f59e0b, #7c3aed)",
                color: "#ffffff",
                border: "none",
                borderRadius: 11,
                padding: "10px 14px",
                fontSize: 12.5,
                fontWeight: 900,
                cursor: savingNote ? "wait" : "pointer",
                boxShadow: "0 4px 16px rgba(124, 58, 237, 0.35)",
                fontFamily: "inherit",
                marginTop: 2,
              }}
            >
              {savingNote ? "Saving Note…" : `🔔 Save Ride Reminder for ${selectedDate}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
