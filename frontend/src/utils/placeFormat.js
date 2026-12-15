/**
 * Sanitize place names and route strings so raw GPS coordinates like
 * "(12.933700, 77.539360)" or "12.9337, 77.5393" are hidden from the UI,
 * while preserving the raw string internally for backend API routing.
 */
export function formatPlaceName(raw, fallback = "Selected Location") {
  if (raw == null) return "";
  let s = String(raw).trim();
  if (!s) return "";

  // Remove parenthesized coordinate tags anywhere inside the string
  s = s.replace(/\s*\(\s*-?\d{1,3}(?:\.\d+)?\s*,\s*-?\d{1,3}(?:\.\d+)?\s*\)/g, "").trim();

  // Remove trailing "@ lat, lng" or "- lat, lng"
  s = s.replace(/\s*[@\-–]\s*-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}\s*$/g, "").trim();

  // Replace standalone decimal GPS coordinates (e.g., "12.933700, 77.539360")
  if (/^-?\d{1,3}(?:\.\d+)?\s*,\s*-?\d{1,3}(?:\.\d+)?$/.test(s)) {
    return fallback;
  }

  // Also scrub any leftover inline high-precision lat,lng tokens inside sentences
  s = s.replace(/-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g, fallback);

  return s.replace(/\s{2,}/g, " ").trim() || fallback;
}
