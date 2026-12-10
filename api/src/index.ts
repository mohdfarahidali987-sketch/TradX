import "dotenv/config";
import cors from "cors";
import express from "express";
import { Queue, QueueEvents } from "bullmq";
import { createClient } from "redis";
import { BOOK_CACHE_KEY, ORDER_QUEUE, OrderInputSchema, redisConnectionFromEnv } from "@tradex/shared";

const app = express();
const port = Number(process.env.API_PORT ?? 3000);
const connection = redisConnectionFromEnv();
const orderQueue = new Queue(ORDER_QUEUE, { connection });
const queueEvents = new QueueEvents(ORDER_QUEUE, { connection });
const redis = createClient({ url: process.env.REDIS_URL ?? "redis://localhost:6379" });

app.use(cors());
app.use(express.json({ limit: "32kb" }));

app.get("/api/v1/health", (_request, response) => response.json({ status: "ok" }));

app.get("/api/v1/orderbook", async (_request, response, next) => {
  try {
    const snapshot = await redis.get(BOOK_CACHE_KEY);
    response.json(snapshot ? JSON.parse(snapshot) : {
      market: "BTC-USD", bids: [], asks: [], updatedAt: new Date().toISOString()
    });
  } catch (error) { next(error); }
});

app.post("/api/v1/order", async (request, response, next) => {
  const parsed = OrderInputSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid order", details: parsed.error.flatten() });
    return;
  }
  if (parsed.data.baseAsset !== "BTC" || parsed.data.quoteAsset !== "USD") {
    response.status(400).json({ error: "Only the BTC-USD market is available" });
    return;
  }

  try {
    const job = await orderQueue.add("place-order", parsed.data, {
      removeOnComplete: { age: 3600, count: 1000 },
      removeOnFail: { age: 86400, count: 1000 }
    });
    const result = await job.waitUntilFinished(queueEvents, 10_000);
    response.status(201).json(result);
  } catch (error) { next(error); }
});

app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  console.error(error);
  const message = error instanceof Error ? error.message : "Unexpected server error";
  response.status(503).json({ error: "Order service unavailable", message });
});

await redis.connect();
await queueEvents.waitUntilReady();
const server = app.listen(port, () => console.info(`TradeX API listening on http://localhost:${port}`));

async function shutdown() {
  server.close();
  await Promise.all([orderQueue.close(), queueEvents.close(), redis.quit()]);
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
