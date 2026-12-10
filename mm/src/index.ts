import "dotenv/config";

const api = process.env.API_URL ?? "http://localhost:3000";
const center = Number(process.env.MARKET_MID_PRICE ?? 65000);
const size = Number(process.env.MARKET_MAKER_SIZE ?? 0.02);
const orders = [
  { side: "buy", type: "limit", price: center * 0.995, quantity: size, timeInForce: "GTC" },
  { side: "sell", type: "limit", price: center * 1.005, quantity: size, timeInForce: "GTC" }
];

for (const order of orders) {
  const response = await fetch(`${api}/api/v1/order`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(order)
  });
  if (!response.ok) throw new Error(`Market maker seed order failed: ${await response.text()}`);
}
console.info(`Seeded demo BTC-USD liquidity around $${center}`);
