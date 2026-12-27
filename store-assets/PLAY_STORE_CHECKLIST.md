# Checklista publikacji Solnyx w Google Play Console (Opcja B)

Ten przewodnik przeprowadzi Cię krok po kroku przez **Testy wewnętrzne** / **Testy zamknięte** oraz publikację produkcyjną aplikacji **Solnyx** (`app.solnyx.sky`).

## 1. Pliki już przygotowane w projekcie
- **Pakiet do Google Play Console:** `android/app/build/outputs/bundle/release/app-release.aab` (podpisany!)
- **APK podpisany dla znajomych (opcjonalnie poza sklepem):** `android/app/build/outputs/apk/release/app-release.apk`
- **Ikona Sklepu Play (512×512 PNG, bez przezroczystości):** `store-assets/solnyx-icon-512.png`
- **Grafika główna (1024×500 PNG):** `store-assets/solnyx-feature-1024x500.png`
- **10 zrzutów ekranu z telefonu (1080×2340 PNG):** `store-assets/screenshots/` *(Google Play przyjmuje maks. 8 na telefon — wybierz swoje ulubione 8)*
- **Polityka prywatności (PL + EN):** `docs/privacy-policy.html` *(gotowa — z adresem `jott2004@gmail.com` i profilem `https://github.com/jott2004pl`)*
- **Klucz podpisujący (POZA repozytorium Git!):** `C:\Users\jaros\.gemini\antigravity\scratch\solnyx-keys\solnyx-upload.jks`
  > **WAŻNE:** Zrób kopię zapasową folderu `solnyx-keys` w bezpiecznym miejscu (np. menedżer haseł / zaszyfrowany pendrive). Bez tego klucza nie będziesz mógł publikować aktualizacji (chyba że zresetujesz klucz przesyłania przez support Google Play App Signing).

## 2. Opublikowanie Polityki prywatności i wersji iPhone PWA (darmowe)
1. Wrzuć projekt na GitHuba (`https://github.com/jott2004pl/solnyx`).
2. W repozytorium wejdź w **Settings → Pages → Build and deployment**: wybierz branch `main` i folder `/docs` → **Save**.
3. Po 1–2 minutach otrzymasz dwa publiczne adresy (przy założeniu nazwy repozytorium `solnyx`):
   - **Polityka prywatności (do Google Play Console):** `https://jott2004pl.github.io/solnyx/privacy-policy.html`
   - **Wersja iPhone PWA (Safari → Udostępnij → Do ekranu początkowego):** `https://jott2004pl.github.io/solnyx/`
4. Po późniejszych zmianach w aplikacji uruchamiaj `npm run build:pages`, aby odświeżyć folder `docs/` (z zachowaniem `privacy-policy.html`).

## 3. Utworzenie aplikacji w Google Play Console
1. Zarejestruj konto **Google Play Developer** (jednorazowa opłata \$25 USD + weryfikacja tożsamości).
2. Kliknij **Utwórz aplikację**:
   - Nazwa: **Solnyx**
   - Domyślny język: **Polski (pl-PL)** lub **Angielski (en-US)**
   - Typ: **Aplikacja**, **Bezpłatna**.
3. W **Play App Signing** zaakceptuj domyślne zarządzanie kluczem podpisującym przez Google.

## 4. Testy wewnętrzne (dla znajomych — od razu bez blokad!)
1. Wejdź w **Testowanie → Testy wewnętrzne → Utwórz nową wersję**.
2. Wgraj plik `app-release.aab`.
3. Dodaj adresy Gmail znajomych do listy testerów i wyślij im **link zaproszenia**.
4. Znajomi instalują **Solnyx** jednym kliknięciem prosto ze Sklepu Play (zero ostrzeżeń Play Protect, automatyczne aktualizacje!).

## 5. Formularze wymagane przed Testami zamkniętymi / Produkcją
- **Polityka prywatności:** wklej URL z GitHub Pages.
- **Dostęp do aplikacji:** wszystkie funkcje dostępne bez logowania.
- **Reklamy:** *Nie, moja aplikacja nie zawiera reklam*.
- **Ocena treści (IARC):** aplikacja narzędziowa / informacyjna (brak przemocy, hazardu, treści dla dorosłych).
- **Grupa docelowa:** np. 13+ lub wszyscy.
- **Bezpieczeństwo danych (Data Safety):**
  - Czy aplikacja zbiera lub udostępnia dane? **Tak** (przesyła lokalizację tymczasowo do API pogodowych/astronomicznych).
  - Typ danych: *Lokalizacja przybliżona* oraz *Lokalizacja dokładna* — wyłącznie **Działanie aplikacji**, **szyfrowane (HTTPS)**, **nieużywane do reklam ani śledzenia**, **przetwarzane efemerycznie (niezapisywane na serwerze)**.
- **Testy zamknięte (nowe konta osobiste):** dodaj min. **12 testerów** i utrzymaj aktywny test przez **14 dni z rzędu**, aby odblokować produkcję.

## 6. Karta sklepu (grafiki)
- Wgraj `store-assets/solnyx-icon-512.png` (ikona 512×512).
- Wgraj `store-assets/solnyx-feature-1024x500.png` (grafika główna 1024×500).
- Wgraj od **2 do 8** zrzutów ekranu z folderu `store-assets/screenshots/` (1080×2340 PNG, proporcje 9:19.5 — przygotowano 10 propozycji, żebyś mógł wybrać ulubione 8; Google Play pozwala maksymalnie na **8 zrzutów telefonicznych**).
  - Polecany zestaw 8: `01-dzis-horyzont.png`, `02-dzis-radar-nieba.png`, `03-dzis-os-czasu-dlugosc-dnia.png`, `04-dzis-dni-przed-i-po.png`, `05-dzis-oswietlenie-swiata.png`, `06-zjawiska-zacmienia-ksiezyca.png`, `07-zjawiska-zacmienia-slonca.png`, `08-mapa-i-ulubione.png` (dodatkowo masz w zapasie `09-opcje-wybor-jezyka.png` i `10-zjawiska-ksiezyc-pogoda.png`).
