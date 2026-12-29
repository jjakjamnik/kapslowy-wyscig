# Kapsel Racing

Gra wyścigowa kapsli, uruchamiana jako strona/PWA.

## Struktura projektu

- `index.html`, `style.css`, `selection-screens.css` — interfejs gry.
- `game.js` — fizyka, sterowanie, wyścig i audio.
- `campaign.js`, `campaign/campaign.json` — kampania i jej konfiguracja.
- `campaign/tracks/NN/` — komplet zasobów każdej planszy: grafika, geometria JSON i README.
- `skins/` — bazowy kapsel i wszystkie skórki.
- `music/` — muzyka menu, muzyka plansz i efekty dźwiękowe.
- `assets/menu/` — elementy graficzne interfejsu.
- `assets/plansza/` — grafika bazowa używana przez edytor tras.
- `edytor.html` — edytor geometrii tras.
- `scripts/` — narzędzia pomocnicze do optymalizacji zasobów.

## Plansze kampanii

| Nr | Plansza | Grafika | Geometria |
|---:|---|---|---|
| 01 | Boisko szkolne | `campaign/tracks/01/STAGE01_final.webp` | `campaign/tracks/01/STAGE01_final.json` |
| 02 | Stół bilardowy | `campaign/tracks/02/STAGE02_final.webp` | `campaign/tracks/02/STAGE02_final.json` |
| 03 | Stół śniadaniowy | `campaign/tracks/03/STAGE03_nowyfinal.webp` | `campaign/tracks/03/STAGE03_final.json` |
| 04 | Ławka w klasie | `campaign/tracks/04/STAGE04_final.webp` | `campaign/tracks/04/STAGE04_final.json` |
| 05 | Plaża | `campaign/tracks/05/STAGE05_final.jpeg` | `campaign/tracks/05/STAGE05_final.json` |
| 06 | Basen | do przygotowania | do przygotowania |
| 07 | Warsztat | do przygotowania | do przygotowania |
| 08 | Głos społeczności | do ustalenia | do ustalenia |

## Zasady porządkowania zasobów

- Nowe zasoby planszy trafiają wyłącznie do jej katalogu `campaign/tracks/NN/`, poza muzyką.
- Muzyka plansz trafia do `music/STAGENN_music.mp3`.
- Wszystkie skórki, również bazowa, trafiają do `skins/`.
- Nie usuwaj plików tylko na podstawie nazwy. Najpierw sprawdź odwołania w HTML/CSS/JS/JSON.
- Geometrię eksportuj z edytora jako `STAGENN_final.json`.

## Edycja

Edytor: https://jjakjamnik.github.io/kapslowy-wyscig/edytor.html

Każda plansza ma własny folder. Po zmianie nazwy lub położenia zasobu zaktualizuj wszystkie lokalne odwołania i tę inwentaryzację.
