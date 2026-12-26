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
| `campaign/tracks/01/STAGE01_final.json` | Dane geometrii planszy nr 1 |
| `campaign/tracks/01/STAGE1_final.jpeg` | Grafika planszy nr 1 |
| `skins/KAPSEL-final.png` | Bazowa grafika kapsla |
| `manifest.webmanifest` | Konfiguracja instalacji PWA |

## Zasoby

- `assets/menu/` — grafika menu i ikona aplikacji.
- `assets/plansza/` — materiał referencyjny wykorzystywany przez edytor.
- `campaign/tracks/01/` … `campaign/tracks/08/` — komplet plików każdej planszy w osobnym katalogu.
- `skins/` — bazowy kapsel i warianty skórek.
- `assets/edytor/` — dodatkowe zasoby edytora (jeśli będą potrzebne).
- `music/` — dźwięki i muzyka gry.

## Edycja planszy

Edytuj planszę w [edytorze](https://jjakjamnik.github.io/kapslowy-wyscig/edytor.html), a gotowy eksport planszy 1 zapisuj w `campaign/tracks/01/STAGE01_final.json`. Każda kolejna plansza powinna mieć własny katalog w `campaign/tracks/`.

Zachowuj kopię działającego JSON przed większymi zmianami.

## Backup

Stabilny stan projektu z 24.12.2026 jest zachowany w gałęzi:

`backup/stabilna-wersja-2026-12-24`

Gałąź `main` pozostaje główną wersją publikowaną przez GitHub Pages.
