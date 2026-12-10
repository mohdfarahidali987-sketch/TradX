import { z } from "zod";

export const OrderInputSchema = z.object({
  baseAsset: z.string().trim().min(1).default("BTC"),
  quoteAsset: z.string().trim().min(1).default("USD"),
  price: z.number().positive().optional(),
  quantity: z.number().positive(),
  side: z.enum(["buy", "sell"]),
  type: z.enum(["limit", "market"]).default("limit"),
  timeInForce: z.enum(["GTC", "IOC"]).default("GTC"),
  // Accept the field name used in the early starter while normalizing to timeInForce.
  kind: z.enum(["ioc"]).optional()
}).transform((order) => ({
  ...order,
  timeInForce: order.kind === "ioc" ? "IOC" as const : order.timeInForce
})).superRefine((order, context) => {
  if (order.type === "limit" && order.price === undefined) {
    context.addIssue({ code: "custom", message: "A limit order requires a positive price", path: ["price"] });
  }
});

export type OrderInput = z.infer<typeof OrderInputSchema>;
export type OrderSide = "buy" | "sell";
export type OrderType = "limit" | "market";
export type TimeInForce = "GTC" | "IOC";

export interface Fill {
  tradeId: string;
  price: number;
  quantity: number;
  makerOrderId: string;
  takerOrderId: string;
  side: OrderSide;
  createdAt: string;
}

export interface PriceLevel { price: number; quantity: number }
export interface OrderBookSnapshot {
  market: string;
  bids: PriceLevel[];
  asks: PriceLevel[];
  updatedAt: string;
}
export interface OrderResult {
  orderId: string;
  status: "filled" | "partially_filled" | "open" | "cancelled";
  executedQty: number;
  remainingQty: number;
  fills: Fill[];
  orderBook: OrderBookSnapshot;
}

export function redisConnectionFromEnv() {
  const url = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(url.protocol === "rediss:" ? { tls: {} } : {})
  };
}

export const ORDER_QUEUE = "tradex:orders";
export const BOOK_CACHE_KEY = "tradex:book:BTC-USD";
export const BOOK_CHANNEL = "tradex:book-updates";
