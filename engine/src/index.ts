import "dotenv/config";
import { Worker } from "bullmq";
import { createClient } from "redis";
import { BOOK_CACHE_KEY, BOOK_CHANNEL, ORDER_QUEUE, redisConnectionFromEnv, type OrderInput } from "@tradex/shared";
import { initializeDatabase, recordTrades, closeDatabase } from "@tradex/db";
import { MatchingEngine } from "./matchingEngine.js";

const connection = redisConnectionFromEnv();
const redis = createClient({ url: process.env.REDIS_URL ?? "redis://localhost:6379" });
const engine = new MatchingEngine();

await redis.connect();
await initializeDatabase();
await redis.set(BOOK_CACHE_KEY, JSON.stringify(engine.getSnapshot()));

const worker = new Worker(ORDER_QUEUE, async (job) => {
  const result = engine.placeOrder(job.data as OrderInput);
  await recordTrades(result.orderBook.market, result.fills);
  await redis.set(BOOK_CACHE_KEY, JSON.stringify(result.orderBook));
  await redis.publish(BOOK_CHANNEL, JSON.stringify({ type: "orderbook", data: result.orderBook }));
  if (result.fills.length) {
    await redis.publish(BOOK_CHANNEL, JSON.stringify({ type: "trades", data: result.fills }));
  }
  return result;
}, { connection, concurrency: 1 });

worker.on("completed", (job) => console.info(`Processed order job ${job.id}`));
worker.on("failed", (job, error) => console.error(`Order job ${job?.id ?? "unknown"} failed`, error));
console.info("TradeX matching engine is consuming the Redis order queue");

async function shutdown() {
  await worker.close();
  await redis.quit();
  await closeDatabase();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
