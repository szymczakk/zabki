// Wspólna logika: odległość i liczenie sklepów w promieniu.
// Działa zarówno w przeglądarce (ES module), jak i w Node (CLI).

const EARTH_RADIUS_M = 6371008.8;
const toRad = (deg) => (deg * Math.PI) / 180;

/** Odległość po wielkim okręgu (haversine) w metrach. */
export function distanceMeters(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Zwraca sklepy w promieniu `radius` metrów od (lat, lon), posortowane od najbliższego.
 * `stores` to tablica wierszy [lat, lon, id, street, town, nano].
 */
export function storesWithin(stores, lat, lon, radius) {
  // Szybki filtr prostokątem, zanim policzymy dokładną odległość.
  const dLat = radius / 111320;
  const dLon = radius / (111320 * Math.max(0.01, Math.cos(toRad(lat))));
  const result = [];
  for (const s of stores) {
    if (Math.abs(s[0] - lat) > dLat || Math.abs(s[1] - lon) > dLon) continue;
    const d = distanceMeters(lat, lon, s[0], s[1]);
    if (d <= radius) {
      result.push({ lat: s[0], lon: s[1], id: s[2], street: s[3], town: s[4], nano: !!s[5], distance: d });
    }
  }
  return result.sort((a, b) => a.distance - b.distance);
}

/** Najbliższy sklep (niezależnie od promienia). */
export function nearestStore(stores, lat, lon) {
  let best = null;
  for (const s of stores) {
    const d = distanceMeters(lat, lon, s[0], s[1]);
    if (!best || d < best.distance) {
      best = { lat: s[0], lon: s[1], id: s[2], street: s[3], town: s[4], nano: !!s[5], distance: d };
    }
  }
  return best;
}

/** Poprawna polska odmiana: 1 żabka, 2 żabki, 5 żabek, 22 żabki, 12 żabek. */
export function pluralZabka(n) {
  if (n === 1) return "żabka";
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return "żabki";
  return "żabek";
}

export function formatDistance(m) {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 2 })} km`;
}
