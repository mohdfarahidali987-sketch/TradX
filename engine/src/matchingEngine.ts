import { randomUUID } from "node:crypto";
import type { Fill, OrderBookSnapshot, OrderInput, OrderResult } from "@tradex/shared";

interface RestingOrder {
  orderId: string;
  side: "buy" | "sell";
  price: number;
  quantity: number;
  createdAt: number;
}

export class MatchingEngine {
  private readonly bids: RestingOrder[] = [];
  private readonly asks: RestingOrder[] = [];
  private sequence = 0;

  placeOrder(input: OrderInput): OrderResult {
    const orderId = randomUUID();
    const fills: Fill[] = [];
    let remainingQty = input.quantity;
    const opposite = input.side === "buy" ? this.asks : this.bids;
    const crossingPrice = input.type === "market" ? undefined : input.price;
    const eligible = opposite
      .filter((order) => crossingPrice === undefined || (input.side === "buy" ? order.price <= crossingPrice : order.price >= crossingPrice))
      .sort((a, b) => input.side === "buy" ? a.price - b.price || a.createdAt - b.createdAt : b.price - a.price || a.createdAt - b.createdAt);

    for (const maker of eligible) {
      if (remainingQty <= 0) break;
      const quantity = Math.min(remainingQty, maker.quantity);
      maker.quantity -= quantity;
      remainingQty -= quantity;
      fills.push({
        tradeId: randomUUID(), price: maker.price, quantity,
        makerOrderId: maker.orderId, takerOrderId: orderId,
        side: input.side, createdAt: new Date().toISOString()
      });
    }

    const filledMakers = new Set(eligible.filter((order) => order.quantity <= 0));
    if (filledMakers.size) {
      const activeOpposite = input.side === "buy" ? this.asks : this.bids;
      for (let index = activeOpposite.length - 1; index >= 0; index--) {
        if (filledMakers.has(activeOpposite[index]!)) activeOpposite.splice(index, 1);
      }
    }

    const isLimit = input.type === "limit";
    if (remainingQty > 0 && isLimit && input.timeInForce === "GTC") {
      const resting: RestingOrder = { orderId, side: input.side, price: input.price!, quantity: remainingQty, createdAt: this.sequence++ };
      (input.side === "buy" ? this.bids : this.asks).push(resting);
    }

    const executedQty = input.quantity - remainingQty;
    const status: OrderResult["status"] = remainingQty === 0 ? "filled" : executedQty > 0 ? "partially_filled" : isLimit && input.timeInForce === "GTC" ? "open" : "cancelled";
    return { orderId, status, executedQty, remainingQty, fills, orderBook: this.getSnapshot() };
  }

  getSnapshot(depth = 20): OrderBookSnapshot {
    return {
      market: "BTC-USD",
      bids: this.aggregate(this.bids).sort((a, b) => b.price - a.price).slice(0, depth),
      asks: this.aggregate(this.asks).sort((a, b) => a.price - b.price).slice(0, depth),
      updatedAt: new Date().toISOString()
    };
  }

  private aggregate(orders: RestingOrder[]) {
    const levels = new Map<number, number>();
    for (const order of orders) levels.set(order.price, (levels.get(order.price) ?? 0) + order.quantity);
    return [...levels.entries()].map(([price, quantity]) => ({ price, quantity }));
  }
}
