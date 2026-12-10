"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Level = { price: number; quantity: number };
type Book = { market: string; bids: Level[]; asks: Level[]; updatedAt: string };
type Fill = { tradeId: string; price: number; quantity: number; side: "buy" | "sell" };

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";
const FEED = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8080";
const emptyBook: Book = { market: "BTC-USD", bids: [], asks: [], updatedAt: "" };
const money = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qty = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 5 });
const addRecentFills = (current: Fill[], incoming: Fill[]) => {
  const seen = new Set(current.map((fill) => fill.tradeId));
  return [...incoming.filter((fill) => !seen.has(fill.tradeId)), ...current].slice(0, 5);
};

export default function Home() {
  const [book, setBook] = useState<Book>(emptyBook);
  const [connected, setConnected] = useState(false);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [price, setPrice] = useState("65000");
  const [quantity, setQuantity] = useState("0.01");
  const [type, setType] = useState<"limit" | "market">("limit");
  const [timeInForce, setTimeInForce] = useState<"GTC" | "IOC">("GTC");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastFills, setLastFills] = useState<Fill[]>([]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/v1/orderbook`, { cache: "no-store" });
      if (response.ok) setBook(await response.json());
    } catch { /* The feed status below reports service availability. */ }
  }, []);

  useEffect(() => {
    void refresh();
    const refreshTimer = window.setInterval(() => void refresh(), 5000);
    let socket: WebSocket;
    let retryTimer: number;
    let alive = true;
    const connect = () => {
      if (!alive) return;
      socket = new WebSocket(FEED);
      socket.onopen = () => setConnected(true);
      socket.onclose = () => { setConnected(false); if (alive) retryTimer = window.setTimeout(connect, 1800); };
      socket.onerror = () => socket.close();
      socket.onmessage = (event) => {
        try {
          const update = JSON.parse(event.data);
          if (update.type === "orderbook") setBook(update.data);
          if (update.type === "trades") setLastFills((current) => addRecentFills(current, update.data));
        } catch { /* Ignore malformed feed messages and keep the UI live. */ }
      };
    };
    connect();
    return () => { alive = false; window.clearInterval(refreshTimer); window.clearTimeout(retryTimer); socket?.close(); };
  }, [refresh]);

  const mid = useMemo(() => {
    const bid = book.bids[0]?.price;
    const ask = book.asks[0]?.price;
    if (bid && ask) return (bid + ask) / 2;
    return bid ?? ask ?? 65000;
  }, [book]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch(`${API}/api/v1/order`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ baseAsset: "BTC", quoteAsset: "USD", side, type, price: type === "limit" ? Number(price) : undefined, quantity: Number(quantity), timeInForce })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? result.error ?? "Order could not be placed");
      setBook(result.orderBook);
      if (result.fills?.length) setLastFills((current) => addRecentFills(current, result.fills));
      setMessage(`${result.status.replaceAll("_", " ")} · ${qty(result.executedQty)} BTC filled`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not reach TradeX"); }
    finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen px-4 pb-10 md:px-8">
      <header className="mx-auto flex max-w-7xl items-center justify-between border-b border-white/[0.08] py-5">
        <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-teal-300 font-black text-slate-950">T</div><div><div className="text-lg font-semibold tracking-tight">Trade<span className="text-teal-300">X</span></div><div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">spot exchange</div></div></div>
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400"><span className={`h-2 w-2 rounded-full ${connected ? "bg-teal-300 shadow-[0_0_10px_#5eead4]" : "bg-amber-400"}`} />{connected ? "Live feed" : "Connecting"}</div>
      </header>

      <section className="mx-auto max-w-7xl pt-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div><div className="mb-2 flex items-center gap-3"><span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-xs font-medium text-slate-300">BTC / USD</span><span className="text-xs text-slate-500">Bitcoin · US Dollar</span></div><div className="flex items-baseline gap-3"><h1 className="text-3xl font-semibold tracking-tight">${money(mid)}</h1><span className="text-sm font-medium text-teal-300">Order book midpoint</span></div></div>
          <div className="text-right text-xs text-slate-500">Spot market <span className="mx-2 text-slate-700">/</span> USD</div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="rounded-2xl border border-white/[0.08] bg-[#0e131b]">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4"><div><h2 className="font-medium">Order book</h2><p className="mt-1 text-xs text-slate-500">Aggregated BTC-USD depth</p></div><span className="text-xs text-slate-500">Price <span className="px-2">·</span> Amount</span></div>
            <div className="grid grid-cols-2 gap-6 px-5 pt-4 text-[11px] uppercase tracking-wider text-slate-500"><span>Buy orders <span className="ml-1 text-teal-300">{book.bids.length}</span></span><span className="text-right">Sell orders <span className="ml-1 text-rose-300">{book.asks.length}</span></span></div>
            <div className="grid grid-cols-2 gap-6 px-5 pb-5 pt-3">
              <div className="space-y-1">{book.bids.length ? book.bids.slice(0, 12).map((level, i) => <div key={`${level.price}-${i}`} className="relative flex justify-between overflow-hidden rounded px-2 py-1.5 text-sm"><span className="absolute inset-y-0 right-0 bg-teal-400/[0.07]" style={{ width: `${Math.min(100, level.quantity * 25)}%` }} /><span className="relative font-medium text-teal-300">{money(level.price)}</span><span className="relative tabular-nums text-slate-400">{qty(level.quantity)}</span></div>) : <Empty>Waiting for bids</Empty>}</div>
              <div className="space-y-1">{book.asks.length ? book.asks.slice(0, 12).map((level, i) => <div key={`${level.price}-${i}`} className="relative flex justify-between overflow-hidden rounded px-2 py-1.5 text-sm"><span className="absolute inset-y-0 left-0 bg-rose-400/[0.07]" style={{ width: `${Math.min(100, level.quantity * 25)}%` }} /><span className="relative tabular-nums text-slate-400">{qty(level.quantity)}</span><span className="relative font-medium text-rose-300">{money(level.price)}</span></div>) : <Empty>Waiting for asks</Empty>}</div>
            </div>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-[#0e131b] p-5">
            <div className="mb-5"><h2 className="font-medium">Place order</h2><p className="mt-1 text-xs text-slate-500">Orders are matched by price and arrival time.</p></div>
            <div className="mb-4 grid grid-cols-2 rounded-lg bg-black/30 p-1"><button onClick={() => setSide("buy")} className={`rounded-md py-2 text-sm font-medium transition ${side === "buy" ? "bg-teal-300 text-slate-950" : "text-slate-400 hover:text-white"}`}>Buy BTC</button><button onClick={() => setSide("sell")} className={`rounded-md py-2 text-sm font-medium transition ${side === "sell" ? "bg-rose-400 text-slate-950" : "text-slate-400 hover:text-white"}`}>Sell BTC</button></div>
            <form onSubmit={submit} className="space-y-4">
              <label className="block text-xs text-slate-400">Order type<select value={type} onChange={(event) => setType(event.target.value as "limit" | "market")} className="mt-2 w-full rounded-lg border border-white/10 bg-[#090d13] px-3 py-3 text-sm text-white outline-none focus:border-teal-300/60"><option value="limit">Limit</option><option value="market">Market</option></select></label>
              {type === "limit" && <label className="block text-xs text-slate-400">Price (USD)<input required min="0.01" step="0.01" type="number" value={price} onChange={(event) => setPrice(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#090d13] px-3 py-3 text-sm text-white outline-none focus:border-teal-300/60" /></label>}
              <label className="block text-xs text-slate-400">Amount (BTC)<input required min="0.00000001" step="any" type="number" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#090d13] px-3 py-3 text-sm text-white outline-none focus:border-teal-300/60" /></label>
              <label className="block text-xs text-slate-400">Time in force<select value={timeInForce} onChange={(event) => setTimeInForce(event.target.value as "GTC" | "IOC")} className="mt-2 w-full rounded-lg border border-white/10 bg-[#090d13] px-3 py-3 text-sm text-white outline-none focus:border-teal-300/60"><option value="GTC">Good till cancelled</option><option value="IOC">Immediate or cancel</option></select></label>
              <div className="flex justify-between border-t border-white/[0.07] pt-4 text-xs text-slate-500"><span>Estimated total</span><span className="tabular-nums text-slate-300">${money(Number(quantity || 0) * (type === "limit" ? Number(price || 0) : mid))}</span></div>
              <button disabled={busy} className={`w-full rounded-lg py-3 text-sm font-semibold text-slate-950 transition disabled:cursor-wait disabled:opacity-60 ${side === "buy" ? "bg-teal-300 hover:bg-teal-200" : "bg-rose-400 hover:bg-rose-300"}`}>{busy ? "Submitting…" : `${side === "buy" ? "Buy" : "Sell"} BTC`}</button>
              {message && <p aria-live="polite" className="rounded-lg bg-white/[0.04] px-3 py-2 text-xs text-slate-300">{message}</p>}
            </form>
          </section>
        </div>

        <section className="mt-5 rounded-2xl border border-white/[0.08] bg-[#0e131b]">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4"><div><h2 className="font-medium">Recent fills</h2><p className="mt-1 text-xs text-slate-500">Trades from the live matching engine</p></div><span className="text-xs text-slate-500">{lastFills.length} recent</span></div>
          {lastFills.length ? <div className="divide-y divide-white/[0.05]">{lastFills.map((fill) => <div key={fill.tradeId} className="grid grid-cols-3 px-5 py-3 text-sm"><span className={fill.side === "buy" ? "text-teal-300" : "text-rose-300"}>{fill.side.toUpperCase()}</span><span className="text-right tabular-nums">${money(fill.price)}</span><span className="text-right tabular-nums text-slate-400">{qty(fill.quantity)} BTC</span></div>)}</div> : <div className="px-5 py-7 text-center text-sm text-slate-500">No trades yet. Place a crossing order to generate a fill.</div>}
        </section>
        <footer className="mt-6 flex flex-wrap justify-between gap-2 text-[11px] text-slate-600"><span>TradeX learning exchange · BTC-USD</span><span>Matching engine demo · No real assets</span></footer>
      </section>
    </main>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-white/[0.08] px-2 py-6 text-center text-xs text-slate-600">{children}</div>;
}
