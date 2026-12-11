# 🐸 Ile żabek w promieniu?

Aplikacja odpowiada na pytanie: **ile jest sklepów Żabka w promieniu X metrów od wybranego punktu?**

- mapa (Leaflet + OpenStreetMap): wybierz punkt, klikając na mapie, przeciągając pinezkę, wpisując adres lub współrzędne albo przyciskiem „Moja lokalizacja”
- promień ustawiasz suwakiem, w polu liczbowym albo przyciskami (100 m … 5 km)
- wynik z poprawną odmianą („1 żabka / 3 żabki / 21 żabek”), najbliższy sklep i lista sklepów posortowana według odległości
- stan zapisuje się w adresie URL (`#lat,lon,promień`), więc link można komuś wysłać

Wszystko liczy się w przeglądarce, bez backendu: około 13,9 tys. punktów, odległość liczona wzorem haversine.

## Uruchomienie

```bash
npm start                # serwuje public/ na http://localhost:8080
# albo: python3 -m http.server 8080 -d public
```

Geolokalizacja w przeglądarce działa tylko na `localhost` albo przez HTTPS.

## Wiersz poleceń

```bash
node scripts/count.mjs 52.2297 21.0122 500          # -> 21 żabek w promieniu 500 m
node scripts/count.mjs 52.2297 21.0122 500 --list   # plus lista sklepów
```

## Dane

`public/zabki.json` pochodzi z oficjalnego lokalizatora sklepów:
<https://www.zabka.pl/app/uploads/locator-store-data.json>.
Plik nie ma nagłówków CORS, dlatego pobieramy go skryptem, a nie bezpośrednio z przeglądarki.
Żeby odświeżyć dane:

```bash
npm run update-data
```

Skrypt usuwa zduplikowane wpisy (ten sam `locationId`) i czyści adresy z HTML-a.

## Hosting

`public/` to statyczna strona. Można ją wrzucić na GitHub Pages, Netlify albo Cloudflare Pages.
Dane możesz odświeżać ręcznie albo cyklicznie (np. GitHub Action z `npm run update-data`).

## Automatyczna publikacja (GitHub Actions)

Workflow `.github/workflows/pages.yml`:

- **przy każdym pushu do `main`** publikuje zawartość `public/` na gałęzi `gh-pages`, którą serwuje GitHub Pages;
- **co poniedziałek** (04:17 UTC) pobiera świeże dane z zabka.pl; jeśli lista sklepów się zmieniła, commituje je do `main` i publikuje stronę;
- można go też uruchomić ręcznie: zakładka *Actions* → *Dane i publikacja strony* → *Run workflow*.

Strona: https://szymczakk.github.io/zabki/
