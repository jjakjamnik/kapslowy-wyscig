# Kapslowy Wyścig — serwer multiplayer

Ten Worker zapewnia pokoje dla dwóch gości bez logowania. Gra pozostaje hostowana na GitHub Pages.

## Wymagania
- Konto Cloudflare (plan Workers Free wystarcza do pierwszych testów).
- Node.js i npm do wdrożenia przez Wrangler.

## Wdrożenie
W katalogu `cloudflare`:
1. Zainstaluj Wrangler: `npm install --save-dev wrangler`
2. Zaloguj się: `npx wrangler login`
3. Wdróż: `npx wrangler deploy`
4. Skopiuj adres Worker, np. `https://kapslowy-wyscig-online.<twoj-subdomenowy>.workers.dev`.

## Endpointy
- `GET /health` — test działania.
- `POST /api/create` z JSON `{"name":"Gracz"}` — tworzy pokój i zwraca kod oraz token gospodarza.
- `POST /api/join` z JSON `{"code":"ABC234","name":"Gość"}` — dołącza drugiego gracza.
- `/ws/<KOD>?token=<TOKEN>` — WebSocket do przekazywania zdarzeń.

Token gościa jest tymczasowym kluczem pokoju, a nie kontem użytkownika. Nie umieszczaj sekretów Cloudflare w kodzie przeglądarki.

## Ważne
Serwer jest przygotowany jako warstwa transportowa i obsługi pokoi. Integracja z fizyką gry (gospodarz jako autorytatywna symulacja, ruchy gościa i synchronizacja stanu) jest osobnym etapem. Nie włączaj jeszcze przycisku online w głównym menu.
