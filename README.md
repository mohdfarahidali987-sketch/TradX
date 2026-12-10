# TradeX

A learning project that simulates a BTC/USD spot exchange with a price-time-priority order book.

## Features

- REST API for limit and market orders
- Redis/BullMQ order queue and matching engine
- Live order book updates over WebSockets
- PostgreSQL trade records
- Next.js and Tailwind CSS trading interface
- Docker Compose development environment

## Run

Requirements: Node.js 20+, npm, and Docker Desktop.

```sh
npm install
docker compose -f docker/compose.yaml up --build
```

Open the app at [http://localhost:3001](http://localhost:3001). The API runs on port `3000` and WebSocket feed on port `8080`.

To seed sample orders, start the optional market maker:

```sh
docker compose -f docker/compose.yaml --profile demo up --build
```

## Test

```sh
npm run test:engine
```

## Tech stack

TypeScript · Node.js · Express · Redis · BullMQ · WebSockets · PostgreSQL · Next.js · Tailwind CSS · Docker · Jest

 
