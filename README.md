# Kapslowy Wyścig

Przeglądarkowa gra wyścigowa 2.5D z kapslami. Projekt działa jako strona GitHub Pages i może być instalowany jako PWA.

## Uruchomienie

- Gra: https://jjakjamnik.github.io/kapslowy-wyscig/
- Edytor planszy: https://jjakjamnik.github.io/kapslowy-wyscig/edytor.html

## Najważniejsze pliki

| Plik | Rola |
|---|---|
| `index.html` | Menu, ekran gry i ładowanie aplikacji |
| `game.js` | Rozgrywka, fizyka, kolizje i obsługa planszy |
| `style.css` | Wygląd gry |
| `edytor.html` | Niezależny edytor tras i stref |
| `STAGE01_final.json` | Aktualne dane planszy nr 1 — jedyne źródło geometrii Stage 01 |
| `STAGE1_final.jpeg` | Aktualna grafika planszy nr 1 |
| `KAPSEL-final.png` | Bazowa grafika kapsla |
| `manifest.webmanifest` | Konfiguracja instalacji PWA |

## Zasoby

- `assets/menu/` — grafika menu i ikona aplikacji.
- `assets/plansza/` — starszy materiał źródłowy planszy; aktywna grafika znajduje się w katalogu głównym.
- `assets/edytor/` — miejsce na zasoby edytora.
- `music/` — dźwięki i muzyka gry.

## Edycja planszy

Edytuj planszę w [edytorze](https://jjakjamnik.github.io/kapslowy-wyscig/edytor.html), a gotowy eksport zapisuj jako `STAGE01_final.json`. Nie zmieniaj nazwy pliku bez równoczesnej zmiany odwołań w `game.js` i `edytor.html`.

Zachowuj kopię działającego JSON przed większymi zmianami.

## Backup

Stabilny stan projektu z 24.12.2026 jest zachowany w gałęzi:

`backup/stabilna-wersja-2026-12-24`

Gałąź `main` pozostaje główną wersją publikowaną przez GitHub Pages.
