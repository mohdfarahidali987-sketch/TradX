import "dotenv/config";
import { WebSocketServer, WebSocket } from "ws";
import { createClient } from "redis";
import { BOOK_CHANNEL } from "@tradex/shared";

const port = Number(process.env.WS_PORT ?? 8080);
const server = new WebSocketServer({ port });
const subscriber = createClient({ url: process.env.REDIS_URL ?? "redis://localhost:6379" });

server.on("connection", (socket) => {
  socket.send(JSON.stringify({ type: "connection", data: { status: "connected" } }));
});

await subscriber.connect();
await subscriber.subscribe(BOOK_CHANNEL, (message) => {
  for (const client of server.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
});
console.info(`TradeX WebSocket feed listening on ws://localhost:${port}`);

async function shutdown() {
  server.close();
  await subscriber.quit();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
