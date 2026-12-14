import { storesWithin, nearestStore, pluralZabka, formatDistance } from "./geo.js";

const $ = (id) => document.getElementById(id);
const els = {
  form: $("search-form"), search: $("search"), locate: $("locate"),
  range: $("radius-range"), input: $("radius-input"),
  count: $("count"), countLabel: $("count-label"), nearest: $("nearest"),
  list: $("list"), meta: $("meta"),
};

const MAX_LIST = 300; // ponad tyle wierszy lista robi się bezużyteczna
let stores = [];
let center = null; // L.LatLng
let radius = 500;

// ---------- Mapa ----------
const map = L.map("map", { preferCanvas: true }).setView([52.07, 19.48], 6);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const allLayer = L.layerGroup().addTo(map);   // wszystkie sklepy (blade kropki)
const hitLayer = L.layerGroup().addTo(map);   // sklepy w promieniu
const circle = L.circle([0, 0], { radius, color: "#1f8a3a", weight: 2, fillOpacity: 0.08 });
const pin = L.marker([0, 0], { draggable: true });

pin.on("drag", () => { center = pin.getLatLng(); circle.setLatLng(center); update(false); });
pin.on("dragend", () => update(true));
map.on("click", (e) => setCenter(e.latlng));

// ---------- Logika ----------
function setCenter(latlng, { fit = false } = {}) {
  center = L.latLng(latlng);
  pin.setLatLng(center).addTo(map);
  circle.setLatLng(center).addTo(map);
  update(true);
  if (fit) map.fitBounds(circle.getBounds(), { padding: [30, 30] });
}

function setRadius(r, { fit = false } = {}) {
  r = Math.round(Number(r));
  if (!Number.isFinite(r) || r <= 0) return;
  radius = r;
  els.input.value = r;
  els.range.value = Math.min(r, Number(els.range.max));
  document.querySelectorAll(".presets button").forEach((b) => b.classList.toggle("active", Number(b.dataset.r) === r));
  circle.setRadius(r);
  update(true);
  if (fit && center) map.fitBounds(circle.getBounds(), { padding: [30, 30] });
}

function storeLabel(s) {
  return `${s.street}, ${s.town}`;
}

function update(full) {
  if (!center || !stores.length) return;
  const found = storesWithin(stores, center.lat, center.lng, radius);

  els.count.textContent = found.length;
  els.countLabel.textContent = `${pluralZabka(found.length)} w promieniu ${formatDistance(radius)}`;

  const nearest = found[0] ?? nearestStore(stores, center.lat, center.lng);
  els.nearest.textContent = nearest ? `Najbliższa: ${formatDistance(nearest.distance)} — ${storeLabel(nearest)}` : "";

  hitLayer.clearLayers();
  for (const s of found) {
    L.circleMarker([s.lat, s.lon], { radius: 6, color: "#fff", weight: 1.5, fillColor: "#1f8a3a", fillOpacity: 1 })
      .bindTooltip(`${storeLabel(s)}<br>${formatDistance(s.distance)}${s.nano ? " · Żabka Nano" : ""}`)
      .addTo(hitLayer);
  }

  if (!full) return; // podczas przeciągania nie przebudowujemy listy ani URL
  renderList(found);
  history.replaceState(null, "", `#${center.lat.toFixed(5)},${center.lng.toFixed(5)},${radius}`);
}

function renderList(found) {
  els.list.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (const s of found.slice(0, MAX_LIST)) {
    const li = document.createElement("li");
    const dist = document.createElement("span");
    dist.className = "dist";
    dist.textContent = formatDistance(s.distance);
    const name = document.createElement("span");
    name.textContent = storeLabel(s);
    if (s.nano) {
      const tag = document.createElement("span");
      tag.className = "nano";
      tag.textContent = "Nano";
      name.append(tag);
    }
    li.append(dist, name);
    li.title = s.id;
    li.addEventListener("click", () => map.setView([s.lat, s.lon], Math.max(map.getZoom(), 17)));
    frag.append(li);
  }
  if (found.length > MAX_LIST) {
    const li = document.createElement("li");
    li.textContent = `…i ${found.length - MAX_LIST} więcej`;
    frag.append(li);
  }
  els.list.append(frag);
}

// ---------- Sterowanie ----------
els.range.addEventListener("input", () => setRadius(els.range.value));
els.input.addEventListener("change", () => setRadius(els.input.value, { fit: true }));
document.querySelectorAll(".presets button").forEach((b) =>
  b.addEventListener("click", () => setRadius(b.dataset.r, { fit: true })));

els.locate.addEventListener("click", () => {
  if (!navigator.geolocation) return alert("Twoja przeglądarka nie obsługuje geolokalizacji.");
  els.locate.disabled = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => { els.locate.disabled = false; setCenter([pos.coords.latitude, pos.coords.longitude], { fit: true }); },
    (err) => { els.locate.disabled = false; alert(`Nie udało się ustalić lokalizacji: ${err.message}`); },
    { enableHighAccuracy: true, timeout: 15000 },
  );
});

els.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = els.search.value.trim();
  if (!q) return;
  // Akceptujemy też współrzędne wpisane wprost: "52.23, 21.01"
  const m = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (m) return setCenter([Number(m[1]), Number(m[2])], { fit: true });
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=pl&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { "Accept-Language": "pl" } });
    const [hit] = await res.json();
    if (!hit) return alert("Nie znaleziono adresu.");
    setCenter([Number(hit.lat), Number(hit.lon)], { fit: true });
  } catch (err) {
    alert(`Błąd wyszukiwania adresu: ${err.message}`);
  }
});

// ---------- Start ----------
async function init() {
  const data = await (await fetch("zabki.json")).json();
  stores = data.stores;
  const date = new Date(data.updated).toLocaleDateString("pl-PL");
  els.meta.innerHTML = `Dane: ${stores.length.toLocaleString("pl-PL")} sklepów z <a href="${data.source}" target="_blank" rel="noopener">lokalizatora Żabki</a>, stan na ${date}.`;

  for (const s of stores) {
    L.circleMarker([s[0], s[1]], { radius: 2.5, stroke: false, fillColor: "#3b9b4f", fillOpacity: 0.35, interactive: false })
      .addTo(allLayer);
  }

  // Stan z adresu URL: #lat,lon,promień
  const [lat, lon, r] = location.hash.slice(1).split(",").map(Number);
  if (Number.isFinite(r) && r > 0) setRadius(r);
  else setRadius(radius);
  if (Number.isFinite(lat) && Number.isFinite(lon)) setCenter([lat, lon], { fit: true });
}

init().catch((err) => { els.meta.textContent = `Nie udało się wczytać danych: ${err.message}`; });
