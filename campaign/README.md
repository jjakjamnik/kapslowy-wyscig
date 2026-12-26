# Kampania Kapslowego Wyścigu

Kampania składa się z 8 tras. Na początku dostępna jest tylko trasa 01.
Wygranie bieżącej trasy odblokowuje następną. Samo ukończenie wyścigu bez zwycięstwa nie odblokowuje kolejnej trasy.

## Pliki
- `campaign.json` — lista ośmiu tras i reguła odblokowywania (na razie dokument konfiguracyjny; gra nie korzysta jeszcze z niego).
- `tracks/01/` — komplet aktywnych plików pierwszej trasy: grafika, geometria i dokumentacja.
- `tracks/02/` … `tracks/08/` — osobne katalogi kolejnych plansz; gotowe zasoby trafiają do właściwego numeru.

## Ważne
Każda plansza ma własny katalog. Ścieżki do gotowych plików muszą być zgodne z `game.js`, `index.html`, `edytor.html` i `campaign.json`.
