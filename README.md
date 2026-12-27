<p align="center">
  <img src="public/solnyx-icon.svg" alt="Solnyx icon" width="112" height="112" />
</p>

<h1 align="center">Solnyx</h1>

<p align="center">
  <strong>Słońce, Księżyc, zmierzchy, długość dnia i zaćmienia — dla dowolnej lokalizacji na świecie.</strong><br />
  <em>Sun, Moon, twilights, exact day length, and eclipses — for any location on Earth.</em>
</p>

---

## Polski

**Solnyx** to aplikacja na Androida (React + Vite + Capacitor) prezentująca dokładne dane astronomiczne i pogodowe dla aktualnej pozycji GPS lub dowolnego punktu wybranego na mapie.

### Główne funkcje
- **Przekrój horyzontu (24h) i Radar nieba 360°** — rzeczywista wysokość (elewacja) i azymut Słońca oraz Księżyca z bieżącym znacznikiem czasu, przyciskiem powiększenia, godzinami wschodu, górowania i zachodu oraz fazą Księżyca.
- **Interaktywna oś czasu 24h** — pasma nocy astronomicznej, świtów/zmierzchów (astronomicznego, żeglarskiego, cywilnego / niebieskiej godziny), złotej godziny i dnia z dokładnym startem, końcem i czasem trwania (`HH:MM:SS`).
- **Długość dnia** — dokładność do sekund, porównanie do najkrótszego i najdłuższego dnia w roku, zmiana względem wczoraj oraz lista **dni przed i po (±1 do ±7)** z przełącznikiem skali (*Realna 24h* / *Zbliżenie różnic*).
- **Zjawiska i zaćmienia** — chronologiczna lista 5 najbliższych zjawisk księżycowych (**Superksiężyc**, **Mikroksiężyc**, **Niebieski Księżyc**, **Czarny Księżyc**, zaćmienia częściowe, półcieniowe i całkowite **Krwawy Księżyc**), schemat cienia Ziemi, porównanie wielkości tarczy pół-na-pół (`384 400 km`), pasek odległości, najbliższe lokalne zaćmienie Słońca oraz 5 najbliższych zaćmień Słońca na świecie z mini-wizualizacją SVG.
- **Mapa, wyszukiwarka i ulubione** — interaktywna mapa OpenStreetMap (Leaflet) z wyborem dowolnego punktu, wyszukiwaniem miast i listą ulubionych lokalizacji.
- **Powiadomienia lokalne** — przypomnienia przed wybranymi zjawiskami (0–60 min wcześniej).
- **10 języków** (auto-wykrywanie języka telefonu + wybór w dolnym arkuszu z flagami): Polski, English, Deutsch, Čeština, Slovenčina, Українська, Magyar, Hrvatski, Slovenščina, Srpski (latinica).

### Źródła danych (bez kluczy API)
- Słońce i zmierzchy: `api.sunrise-sunset.org`
- Księżyc i fazy: `aa.usno.navy.mil` (USNO)
- Pogoda i strefa czasowa: `open-meteo.com`
- Geokodowanie: `bigdatacloud.net` & Open-Meteo Geocoding
- Mapa: OpenStreetMap (Leaflet)
- Efemerydy zaćmień i kątów: `astronomy-engine`, `suncalc`

---

## English

**Solnyx** is an Android app (React + Vite + Capacitor) showing accurate astronomical and weather data for your GPS position or any location picked on the map.

### Key Features
- **24h Horizon View & 360° Sky Radar** — real-time Sun & Moon elevation and azimuth with current-time marker, fullscreen zoom, rise/transit/set times, and Moon phase.
- **Interactive 24h Timeline** — tap any twilight, golden hour, daylight, or astronomical night band to see exact start, end, and duration (`HH:MM:SS`).
- **Exact Day Length** — second-precision daylight duration, comparison to the shortest and longest days of the year, delta vs yesterday, and **±1 to ±7 surrounding days** with a *Real 24h* / *Diff zoom* scale toggle.
- **Eclipses & Special Events** — chronological list of the next 5 lunar events (**Supermoon**, **Micromoon**, **Blue Moon**, **Black Moon**, partial/penumbral/total **Blood Moon** eclipses) with Earth shadow diagrams, half-and-half size comparison vs typical `384,400 km` Moon, distance scale, next local solar eclipse, and next 5 global solar eclipses with mini SVG previews.
- **Map, Search & Favorites** — interactive OpenStreetMap (Leaflet) picker, city search, and saved favorites.
- **Local Notifications** — alerts before chosen solar events (0–60 min lead time).
- **10 Languages** (auto-detected + themed bottom-sheet picker): Polski, English, Deutsch, Čeština, Slovenčina, Українська, Magyar, Hrvatski, Slovenščina, Srpski (latinica).

---

## Build & Run

```bash
# Install dependencies
npm install

# Run web dev server
npm run dev

# Build web bundle & sync Android
npm run build
npx cap sync android

# Build Android debug APK
cd android
./gradlew assembleDebug
```

The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.
