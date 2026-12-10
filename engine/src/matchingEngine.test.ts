import { describe, expect, it } from "@jest/globals";
import { MatchingEngine } from "./matchingEngine.js";
import { OrderInputSchema } from "@tradex/shared";

const order = (value: Record<string, unknown>) => {
  const parsed = OrderInputSchema.safeParse(value);
  if (!parsed.success) throw new Error(parsed.error.message);
  return parsed.data;
};

describe("MatchingEngine", () => {
  it("matches crossing orders at the resting order price", () => {
    const engine = new MatchingEngine();
    const sell = engine.placeOrder(order({ side: "sell", type: "limit", price: 100, quantity: 2 }));
    const buy = engine.placeOrder(order({ side: "buy", type: "limit", price: 105, quantity: 1 }));
    expect(buy.executedQty).toBe(1);
    expect(buy.fills[0]?.price).toBe(100);
    expect(engine.getSnapshot().asks).toEqual([{ price: 100, quantity: 1 }]);
    expect(sell.status).toBe("open");
  });

  it("uses price priority and then FIFO at the same price", () => {
    const engine = new MatchingEngine();
    const first = engine.placeOrder(order({ side: "sell", type: "limit", price: 102, quantity: 1 }));
    engine.placeOrder(order({ side: "sell", type: "limit", price: 101, quantity: 1 }));
    const buy = engine.placeOrder(order({ side: "buy", type: "limit", price: 105, quantity: 2 }));
    expect(buy.fills.map((fill) => fill.price)).toEqual([101, 102]);
    expect(buy.fills[1]?.makerOrderId).toBe(first.orderId);
    expect(engine.getSnapshot().asks).toHaveLength(0);
  });

  it("cancels an unfilled IOC remainder without adding it to the book", () => {
    const engine = new MatchingEngine();
    const result = engine.placeOrder(order({ side: "buy", type: "limit", price: 99, quantity: 3, timeInForce: "IOC" }));
    expect(result.status).toBe("cancelled");
    expect(engine.getSnapshot().bids).toHaveLength(0);
  });
});
