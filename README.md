<p align="center">
  <img src="public/solnyx-icon.svg" alt="Solnyx icon" width="112" height="112" />
</p>

<h1 align="center">Solnyx</h1>

<p align="center">
  <strong>Słońce, Księżyc, zmierzchy, długość dnia, mapa światła świata i zaćmienia — dla dowolnej lokalizacji na świecie.</strong><br />
  <em>Sun, Moon, twilights, exact day length, world sunlight map, and eclipses — for any location on Earth.</em>
</p>

<p align="center">
  <a href="https://jott2004pl.github.io/solnyx/"><strong>iPhone / Web (PWA)</strong></a>
  ·
  <a href="https://jott2004pl.github.io/solnyx/privacy-policy.html"><strong>Polityka prywatności / Privacy Policy</strong></a>
</p>

---

## Polski

**Solnyx** to aplikacja na **Androida** (React + Vite + Capacitor) oraz **iPhone'a / iPada (wersja PWA)** prezentująca dokładne dane astronomiczne i pogodowe dla aktualnej pozycji GPS lub dowolnego punktu wybranego na mapie.

### iPhone / iPad (wersja PWA — bez App Store)
1. Otwórz w **Safari**: [https://jott2004pl.github.io/solnyx/](https://jott2004pl.github.io/solnyx/)
2. Stuknij ikonę **Udostępnij ↑** na dole Safari.
3. Wybierz **„Do ekranu początkowego”** → **Dodaj**.

Aplikacja uruchamia się na pełnym ekranie jak natywna apka, działa także offline (Service Worker) i automatycznie się aktualizuje. *(Lokalne powiadomienia o zjawiskach w tle dostępne są wyłącznie w natywnej aplikacji Android.)*

### Główne funkcje
- **Horyzont (24h), Radar nieba 360° i Świat** — rzeczywista wysokość (elewacja) i azymut Słońca oraz Księżyca z bieżącym znacznikiem czasu, przyciskiem powiększenia, ciągłym łukiem Księżyca (wschód → zachód) oraz godzinami wschodu, górowania, zachodu i fazą Księżyca.
- **Mapa oświetlenia świata 2D (offline)** — dzień, płynna granica świtu/zmierzchu, strefy zmierzchów (cywilny, żeglarski, astronomiczny), noc, punkt pod Słońcem i Księżycem, Twoja lokalizacja, suwak 24h, animacja Play/Pause i powiększenie.
- **Interaktywna oś czasu 24h** — pasma nocy astronomicznej, świtów/zmierzchów (astronomicznego, żeglarskiego, cywilnego / niebieskiej godziny), złotej godziny i dnia z dokładnym startem, końcem i czasem trwania (`HH:MM:SS`).
- **Długość dnia** — dokładność do sekund, porównanie do najkrótszego i najdłuższego dnia w roku, zmiana względem wczoraj oraz lista **dni przed i po (±1 do ±7)** z przełącznikiem skali (*Realna 24h* / *Zbliżenie różnic*).
- **Zjawiska i zaćmienia** — chronologiczna lista 5 najbliższych zjawisk księżycowych (**Superksiężyc**, **Mikroksiężyc**, **Niebieski Księżyc**, **Czarny Księżyc**, zaćmienia częściowe, półcieniowe i całkowite **Krwawy Księżyc**), schemat cienia Ziemi, porównanie wielkości tarczy pół-na-pół (`384 400 km`), pasek odległości, najbliższe lokalne zaćmienie Słońca oraz **5 najbliższych zaćmień Słońca na świecie** z nazwą państwa/akwenu i rozwijaną **mapą obszaru oraz pasa widoczności** (*Zbliżenie / Cały świat*, powiększenie, strefy `>0% / >50% / >80%`, państwa na trasie pasa).
- **Mapa, wyszukiwarka i ulubione** — interaktywna mapa OpenStreetMap (Leaflet) z wyborem dowolnego punktu, wyszukiwaniem miast i listą ulubionych lokalizacji.
- **Powiadomienia lokalne (Android)** — przypomnienia przed wybranymi zjawiskami (0–60 min wcześniej).
- **10 języków** (auto-wykrywanie języka telefonu + wybór w dolnym arkuszu z flagami): Polski, English, Deutsch, Čeština, Slovenčina, Українська, Magyar, Hrvatski, Slovenščina, Srpski (latinica).

### Źródła danych (bez kluczy API)
- Słońce i zmierzchy: `api.sunrise-sunset.org` (z lokalnym fallbackiem `suncalc`)
- Księżyc i fazy: `aa.usno.navy.mil` (USNO)
- Pogoda i strefa czasowa: `open-meteo.com`
- Geokodowanie: `bigdatacloud.net` & Open-Meteo Geocoding
- Mapa: OpenStreetMap (Leaflet) + wektor kontynentów Natural Earth 110m (offline)
- Efemerydy zaćmień, pasa cienia i kątów: `astronomy-engine`, `suncalc`

---

## English

**Solnyx** is an **Android** app (React + Vite + Capacitor) and **iPhone / iPad PWA** showing accurate astronomical and weather data for your GPS position or any location picked on the map.

### iPhone / iPad (PWA — no App Store required)
1. Open in **Safari**: [https://jott2004pl.github.io/solnyx/](https://jott2004pl.github.io/solnyx/)
2. Tap **Share ↑** at the bottom of Safari.
3. Choose **"Add to Home Screen"** → **Add**.

It launches full-screen like a native app, caches assets offline (Service Worker), and updates automatically. *(Background local event notifications are available only in the native Android app.)*

### Key Features
- **24h Horizon, 360° Sky Radar & World** — real-time Sun & Moon elevation and azimuth with current-time marker, fullscreen zoom, continuous rise-to-set Moon arc, rise/transit/set times, and Moon phase.
- **2D World Sunlight Map (offline)** — daylight, smooth terminator, civil/nautical/astronomical twilight bands, night, subsolar & sublunar points, your location, 24h slider, Play/Pause animation, and fullscreen zoom.
- **Interactive 24h Timeline** — tap any twilight, golden hour, daylight, or astronomical night band to see exact start, end, and duration (`HH:MM:SS`).
- **Exact Day Length** — second-precision daylight duration, comparison to the shortest and longest days of the year, delta vs yesterday, and **±1 to ±7 surrounding days** with a *Real 24h* / *Diff zoom* scale toggle.
- **Eclipses & Special Events** — chronological list of the next 5 lunar events (**Supermoon**, **Micromoon**, **Blue Moon**, **Black Moon**, partial/penumbral/total **Blood Moon** eclipses) with Earth shadow diagrams, half-and-half size comparison vs typical `384,400 km` Moon, distance scale, next local solar eclipse, and **next 5 global solar eclipses** with country/ocean labels and expandable **eclipse visibility & path maps** (*Zoom / World*, fullscreen modal, `>0% / >50% / >80%` obscuration zones, countries along the path).
- **Map, Search & Favorites** — interactive OpenStreetMap (Leaflet) picker, city search, and saved favorites.
- **Local Notifications (Android)** — alerts before chosen solar events (0–60 min lead time).
- **10 Languages** (auto-detected + themed bottom-sheet picker): Polski, English, Deutsch, Čeština, Slovenčina, Українська, Magyar, Hrvatski, Slovenščina, Srpski (latinica).

---

## Build & Run

```bash
# Install dependencies
npm install

# Run web dev server
npm run dev

# Build web bundle & sync GitHub Pages /docs (preserves docs/privacy-policy.html)
npm run build:pages

# Build web bundle & sync Android
npm run build
npx cap sync android

# Build Android debug APK
cd android
./gradlew assembleDebug
```

The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Wesprzyj twórcę / Support the Creator
Solnyx jest w 100% darmowy, bez reklam i bez kont. Jeśli aplikacja Ci się przydaje i chcesz wesprzeć jej rozwój:
- **Polska (BLIK · Apple Pay · Karta):** [BuyCoffee.to — buycoffee.to/jott2004](https://buycoffee.to/jott2004)
- **International (PayPal · Card · 0% fee):** [Ko-fi — ko-fi.com/jott2004](https://ko-fi.com/jott2004)

---

## Privacy Policy
[https://jott2004pl.github.io/solnyx/privacy-policy.html](https://jott2004pl.github.io/solnyx/privacy-policy.html)
