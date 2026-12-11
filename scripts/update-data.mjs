// Pobiera aktualną listę sklepów Żabka z oficjalnego lokalizatora
// i zapisuje ją w kompaktowej postaci do public/zabki.json.
//
// Użycie: node scripts/update-data.mjs

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const SOURCE_URL = "https://www.zabka.pl/app/uploads/locator-store-data.json";
const OUT_FILE = fileURLToPath(new URL("../public/zabki.json", import.meta.url));

const res = await fetch(SOURCE_URL, { headers: { "User-Agent": "zabki-w-promieniu/1.0" } });
if (!res.ok) throw new Error(`Błąd pobierania ${SOURCE_URL}: HTTP ${res.status}`);
const raw = await res.json();

const round = (n) => Math.round(n * 1e6) / 1e6;

// Niektóre adresy mają postać "00-508<br>ul. Coś 1" — usuwamy kod pocztowy i HTML.
const cleanStreet = (s) =>
  (s ?? "")
    .replace(/^\s*\d{2}-\d{3}\s*<br\s*\/?>/i, "")
    .replace(/<br\s*\/?>/gi, ", ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();

// Ten sam sklep (locationId) bywa w pliku kilka razy — liczymy go raz.
const seen = new Set();
const stores = [];
for (const s of raw) {
  if (!Number.isFinite(s.lat) || !Number.isFinite(s.lon)) continue;
  const id = s.locationId ?? `${s.lat},${s.lon}`;
  if (seen.has(id)) continue;
  seen.add(id);
  stores.push([round(s.lat), round(s.lon), id, cleanStreet(s.street), (s.town ?? "").trim(), s.isNano ? 1 : 0]);
}

// Zabezpieczenie: jeśli źródło zwróci podejrzanie mało sklepów, nie nadpisujemy danych.
const MIN_STORES = 5000;
if (stores.length < MIN_STORES) {
  throw new Error(`Podejrzanie mało sklepów (${stores.length} < ${MIN_STORES}) — przerywam bez zapisu.`);
}

// Jeśli lista sklepów się nie zmieniła, nie ruszamy pliku (żeby nie było pustych commitów).
const previous = await readFile(OUT_FILE, "utf8").then(JSON.parse).catch(() => null);
if (previous && JSON.stringify(previous.stores) === JSON.stringify(stores)) {
  console.log(`Bez zmian: ${stores.length} sklepów, plik nie został nadpisany.`);
  process.exit(0);
}

const out = {
  source: SOURCE_URL,
  updated: new Date().toISOString(),
  fields: ["lat", "lon", "id", "street", "town", "nano"],
  stores,
};

await writeFile(OUT_FILE, JSON.stringify(out));
console.log(
  `Zapisano ${stores.length} sklepów (pominięto ${raw.length - stores.length} duplikatów/błędnych, ` +
    `wcześniej: ${previous?.stores.length ?? "brak"}) -> ${OUT_FILE}`,
);
