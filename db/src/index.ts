import pg from "pg";
import type { Fill } from "@tradex/shared";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS trades (
      trade_id TEXT PRIMARY KEY,
      market TEXT NOT NULL,
      price NUMERIC(30, 10) NOT NULL,
      quantity NUMERIC(30, 10) NOT NULL,
      maker_order_id TEXT NOT NULL,
      taker_order_id TEXT NOT NULL,
      taker_side TEXT NOT NULL CHECK (taker_side IN ('buy', 'sell')),
      created_at TIMESTAMPTZ NOT NULL
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS trades_market_created_at_idx ON trades (market, created_at DESC)");
}

export async function recordTrades(market: string, fills: Fill[]) {
  if (fills.length === 0) return;
  const values: unknown[] = [];
  const rows = fills.map((fill, index) => {
    const offset = index * 8;
    values.push(fill.tradeId, market, fill.price, fill.quantity, fill.makerOrderId, fill.takerOrderId, fill.side, fill.createdAt);
    return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8})`;
  });
  await pool.query(
    `INSERT INTO trades (trade_id, market, price, quantity, maker_order_id, taker_order_id, taker_side, created_at) VALUES ${rows.join(", ")} ON CONFLICT (trade_id) DO NOTHING`,
    values
  );
}

export async function closeDatabase() { await pool.end(); }
