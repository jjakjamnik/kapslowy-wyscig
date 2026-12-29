# Raport porządkowania projektu — 2026-12-30

## Zakres zmian

Porządki wykonano na gałęzi `chore/project-cleanup-2026-12-30`. Kopia stanu sprzed zmian znajduje się na gałęzi `backup-before-project-cleanup-2026-12-30`.

### 1. Plansze

Każda gotowa plansza ma własny katalog w `campaign/tracks/NN/`.

- `01/`: `STAGE01_final.webp`, `STAGE01_final.json`, `README.md`.
- `02/`: `STAGE02_final.webp`, `STAGE02_final.json`, `README.md`.
- `03/`: `STAGE03_nowyfinal.webp`, `STAGE03_final.json`, `README.md`.
- `04/`: `STAGE04_final.webp`, `STAGE04_final.json`, `README.md`.
- `05/`: `STAGE05_final.jpeg`, `STAGE05_final.json`, `README.md`.
- `06/`, `07/`, `08/`: README i miejsce na przyszłe zasoby.

Przeniesiono grafikę i geometrię planszy 1 z katalogu głównego do `campaign/tracks/01/` i poprawiono odwołania w grze, wyborze planszy oraz konfiguracji kampanii.

Geometrię planszy 2 przemianowano z `NAJNOWSZY02.json` na `STAGE02_final.json`. Poprawiono wszystkie odwołania.

Usunięto nieużywaną, starszą grafikę planszy 3 `STAGE03_final.jpeg`; aktualnie gra korzysta z `STAGE03_nowyfinal.webp`.

### 2. Muzyka i efekty

Muzyka plansz jest teraz w jednym miejscu — `music/`:

- `STAGE01_music.mp3`
- `STAGE02_music.mp3`
- `STAGE03_music.mp3`
- `STAGE04_music.mp3`
- `STAGE05_music.mp3`

Przeniesiono muzykę plansz 3 i 4 z katalogów plansz do `music/`, ujednolicono nazwę pliku planszy 2 i poprawiono ścieżki w `game.js`.

Muzyka menu i efekty dźwiękowe pozostały w `music/`. Szczegółowy spis jest w `music/README.md`.

### 3. Skórki kapsli

Wszystkie skórki są teraz w `skins/`, łącznie z bazowym kapslem `KAPSEL-final.webp`, który przeniesiono z katalogu głównego. Poprawiono ścieżki w kodzie gry i galerii.

**Uwaga dotycząca formatu:** katalog nadal zawiera pliki PNG i WebP. Nie zmieniano samych rozszerzeń, bo to nie byłaby konwersja obrazu. Pełne ujednolicenie formatu wymaga rzeczywistego przetworzenia plików graficznych i ponownej weryfikacji każdej skórki. Lista skórek jest w `skins/README.md`.

### 4. Usunięty widok 3D

Usunięto przycisk 3D z interfejsu oraz powiązaną implementację: projekcję perspektywiczną, mapowanie obrazu na siatkę, rysowanie kapsli w widoku 3D i obsługę przełączania trybu. Gra działa w dotychczasowym widoku 2D. Starsze zapisane stany mogą zawierać pole `viewMode`; nie jest już wykorzystywane.

### 5. Dokumentacja

- Przepisano główny `README.md` i dodano tabelę plansz 1–8.
- Uaktualniono README folderów plansz 1–5.
- Uaktualniono `music/README.md`.
- Dodano `skins/README.md`.
- Ten raport jest pełną notatką z inwentaryzacji.

## Aktualna struktura

```
/
├── index.html
├── game.js
├── campaign.js
├── style.css
├── selection-screens.css
├── edytor.html
├── manifest.webmanifest
├── README.md
├── campaign/
│   ├── campaign.json
│   └── tracks/
│       ├── 01/  # Boisko szkolne
│       ├── 02/  # Stół bilardowy
│       ├── 03/  # Stół śniadaniowy
│       ├── 04/  # Ławka w klasie
│       ├── 05/  # Plaża
│       ├── 06/  # Basen — do przygotowania
│       ├── 07/  # Warsztat — do przygotowania
│       └── 08/  # Głos społeczności — do ustalenia
├── skins/       # wszystkie grafiki kapsli
├── music/       # muzyka menu, plansz i efekty
├── assets/
│   ├── menu/    # grafiki interfejsu
│   ├── plansza/ # źródłowa grafika edytora
│   └── edytor/
├── scripts/     # narzędzia pomocnicze
└── .github/
    └── workflows/
```

## Inwentaryzacja i rzeczy pozostawione celowo

- Grafiki menu z katalogu głównego pozostawiono, ponieważ są bezpośrednio wykorzystywane przez `index.html`.
- `Gemini_Generated_Image_c93159b0f6e11e6c.jpeg` pozostaje ikoną/faviconem aplikacji.
- `assets/plansza/Gemini_Generated_Image_74e5f39e5bd7ee93.webp` pozostaje źródłem tła edytora.
- Zasoby w `assets/menu/` pozostawiono — część jest wykorzystywana przez CSS/HTML, a reszta wymaga osobnego sprawdzenia wizualnego przed usunięciem.
- `campaign/tracks/03/STAGE03_nowyfinal.webp` jest aktualną grafiką planszy 3; starsza nieużywana grafika JPEG została usunięta.
- Nie znaleziono osobnych bibliotek ani plików modeli 3D; usunięto za to wbudowany, nieukończony tryb 3D z kodu gry.
- Nie usuwano skórek ani plików audio, których użycie mogło być nadal potrzebne.

## Do dokończenia w osobnym, bezpiecznym kroku

1. Rzeczywista konwersja wszystkich skórek do jednego formatu (preferowany WebP) i sprawdzenie wyglądu każdej miniatury.
2. Przegląd wizualny pozostałych zasobów menu, by odróżnić duplikaty od plików źródłowych.
3. Test gry w przeglądarce i na telefonie po scaleniu zmian.
4. Dokończenie zawartości plansz 6–8 zgodnie z ustaloną kolejnością kampanii.

