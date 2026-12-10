// CLI: ile jest żabek w promieniu X metrów od punktu?
//
// Użycie: node scripts/count.mjs <lat> <lon> <promień_w_metrach> [--list]
// Przykład: node scripts/count.mjs 52.2297 21.0122 500 --list

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { storesWithin, pluralZabka, formatDistance } from "../public/geo.js";

const args = process.argv.slice(2);
const list = args.includes("--list");
const [lat, lon, radius] = args.filter((a) => a !== "--list").map(Number);

if (![lat, lon, radius].every(Number.isFinite) || radius <= 0) {
  console.error("Użycie: node scripts/count.mjs <lat> <lon> <promień_w_metrach> [--list]");
  process.exit(1);
}

const dataFile = fileURLToPath(new URL("../public/zabki.json", import.meta.url));
const data = JSON.parse(await readFile(dataFile, "utf8"));
const found = storesWithin(data.stores, lat, lon, radius);

console.log(`${found.length} ${pluralZabka(found.length)} w promieniu ${radius} m od (${lat}, ${lon})`);
if (list) {
  for (const s of found) {
    console.log(`  ${formatDistance(s.distance).padStart(9)}  ${s.street}, ${s.town}${s.nano ? " [Nano]" : ""}  (${s.id})`);
  }
}
