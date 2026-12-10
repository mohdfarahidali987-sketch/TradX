# TradeX

TradeX is a learning project for a small spot exchange. Its layout follows the service split used in the 100xDevs Week 1 and Week 2 order book course, with the order flow and contracts adapted into this repository.

## Services

| Folder | Responsibility |
| --- | --- |
| `api/` | Express REST API; validates orders and places them on the Redis-backed queue |
| `engine/` | Price-time-priority matching engine and BullMQ worker |
| `ws/` | WebSocket server that streams order book updates |
| `db/` | PostgreSQL trade persistence and schema |
| `frontend/` | Next.js trading screen styled with Tailwind CSS |
| `mm/` | Optional demo market maker (starts with the `demo` Compose profile) |
| `docker/` | Local Redis, PostgreSQL, and application services |
| `shared/` | Shared order validation, types, and Redis connection settings |

## Run locally

Requirements: Node.js 20+, npm, and Docker with Compose.

```sh
npm install
docker compose -f docker/compose.yaml up --build
```

The UI is at http://localhost:3001, the REST API at http://localhost:3000, and the WebSocket feed at ws://localhost:8080. Start the optional market maker with:

```sh
docker compose -f docker/compose.yaml --profile demo up --build
```

The optional market-maker service seeds one bid and one ask at startup; run it once when you want sample depth in the book.

To run the matching-engine Jest suite locally, use `npm run test:engine`.

## Order API

```sh
curl -X POST http://localhost:3000/api/v1/order \
  -H 'content-type: application/json' \
  -d '{"baseAsset":"BTC","quoteAsset":"USD","side":"buy","type":"limit","price":65000,"quantity":0.01,"timeInForce":"GTC"}'
```

`type` can be `limit` or `market`; `timeInForce` can be `GTC` or `IOC`. A limit order needs a positive `price`. Base and quote assets default to BTC and USD.

## Development

Each service is an npm workspace and can be started with its workspace script. The matching engine keeps the active book in memory; completed fills are written to PostgreSQL, and the latest aggregated book is cached in Redis for the API and WebSocket feed. Restarting the engine currently resets its in-memory open orders.

This is an educational exchange prototype. It does not handle user accounts, balances, authentication, or production financial operations.

## Resume-ready summary

**TradeX — Real-Time BTC/USD Exchange** | Personal Project

- Built a modular TypeScript and Node.js spot exchange with an Express API, Redis/BullMQ order queue, and price-time-priority matching for limit and market orders.
- Added live order book and trade updates over WebSockets, PostgreSQL trade persistence, and a Next.js/Tailwind trading interface; orchestrated the services with Docker Compose.
- Added Jest unit tests for resting-price fills, price priority, FIFO matching, and immediate-or-cancel behavior.

**Technologies:** TypeScript, Node.js, Express, Redis, BullMQ, WebSockets, PostgreSQL, Next.js, Tailwind CSS, Docker, Jest.
