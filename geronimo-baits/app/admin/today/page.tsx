"use client";

import { useEffect, useMemo, useState } from "react";
import AdminNav from "../AdminNav";
import { shopColour } from "@/lib/shop";
import { sheetAction } from "@/lib/sheetAction";
import { buildPourPlan, curingFromBatches, hoursFor, readPriority, readTarget, type Batch, type MakeRow, type OpenOrder } from "@/lib/pourPlan";

// Morning overview: what needs packing, what's overdue, what's out of stock,
// and how the website did yesterday. Everything links through to the detail page.

type Order = {
  orderNumber: string;
  date: string;
  customerName: string;
  grandTotal: string;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
};
type Item = { sku: string; colour: string; product: string; par: number; left: number };
type Daily = { day: string; visitors: number; views: number; orders: number };
type Stats = { daily: Daily[]; totals: { revenue: number; ordersPaid: number; visitors: number } };

const lower = (v: string) => String(v || "").toLowerCase();
const isOnHold = (o: Order) => lower(o.orderStatus).startsWith("on hold");
const isOpen = (o: Order) =>
  !["shipped", "completed", "cancelled"].includes(lower(o.orderStatus)) &&
  !lower(o.paymentStatus).includes("void") &&
  !isOnHold(o);
const isPaid = (o: Order) => lower(o.paymentStatus).startsWith("paid");
const isDealer = (o: Order) => lower(o.paymentMethod) === "dealer";

// "10/12/2026 07:49" or "2026-12-10" → whole days ago
function daysAgo(value: string): number | null {
  const v = String(value || "").trim();
  const dmy = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const ymd = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = dmy
    ? new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]))
    : ymd
      ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))
      : null;
  if (!d) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((today.getTime() - d.getTime()) / 86400000));
}

const fmt = (n: number) => n.toLocaleString("en-ZA");

function Card({
  label,
  value,
  note,
  tone = "green",
  href,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "green" | "yellow" | "red" | "grey";
  href?: string;
}) {
  const colours = {
    green: "border-green-500/40 text-green-400",
    yellow: "border-yellow-500/40 text-yellow-400",
    red: "border-red-500/50 text-red-400",
    grey: "border-white/15 text-gray-300",
  }[tone];
  const body = (
    <div className={`h-full rounded-2xl border bg-black/80 p-5 transition ${colours} ${href ? "hover:bg-zinc-900" : ""}`}>
      <p className="text-xs font-black tracking-[0.25em] text-gray-400">{label}</p>
      <p className="mt-2 text-4xl font-black">{value}</p>
      {note && <p className="mt-1 text-sm text-gray-500">{note}</p>}
    </div>
  );
  return href ? <a href={href}>{body}</a> : body;
}

export default function TodayPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  // Lure types switched off on the Stock page ("Lures I'm selling") don't count here either.
  const [notSelling, setNotSelling] = useState<string[]>([]);
  const [makeRows, setMakeRows] = useState<MakeRow[] | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [target, setTarget] = useState(180);
  const [makeOrders, setMakeOrders] = useState<OpenOrder[]>([]);
  const [priority, setPriority] = useState<string[]>([]);

  useEffect(() => {
    const json = (url: string) =>
      fetch(url, { cache: "no-store" }).then((r) => {
        if (r.status === 401) window.location.href = "/admin/login";
        return r.json();
      });
    json("/api/admin/orders")
      .then((data) => setOrders(Array.isArray(data) ? data : []))
      .catch(() => setError("Couldn't load orders"));
    json("/api/admin/inventory")
      .then((data) => {
        try {
          const saved = JSON.parse(localStorage.getItem("gb_stock_not_selling") || "[]");
          setNotSelling(Array.isArray(saved) ? saved : []);
        } catch {
          /* storage unavailable */
        }
        setItems(Array.isArray(data.items) ? data.items : []);
      })
      .catch(() => setError("Couldn't load stock"));
    Promise.resolve().then(() => {
      setTarget(readTarget());
      setPriority(readPriority());
    });
    Promise.all([sheetAction<{ rows: MakeRow[]; openOrders: OpenOrder[] }>("getMakeList"), sheetAction<{ batches: Batch[] }>("getBatches")])
      .then(([make, prod]) => {
        setMakeRows(make.success ? make.rows || [] : []);
        setMakeOrders(make.success ? make.openOrders || [] : []);
        setBatches(prod.success ? prod.batches || [] : []);
      })
      .catch(() => setMakeRows([]));
    json("/api/admin/stats?days=30")
      .then((data) => data.success && setStats(data))
      .catch(() => {});
  }, []);

  const open = (orders || []).filter(isOpen);
  const toPack = open.filter((o) => isPaid(o) || isDealer(o));
  const awaiting = open.filter((o) => lower(o.paymentStatus) === "pending");
  const overdue = open
    .map((o) => ({ ...o, age: daysAgo(o.date) ?? 0 }))
    .filter((o) => o.age >= 7)
    .sort((a, b) => b.age - a.age);

  const selling = (items || []).filter((i) => !notSelling.includes(i.product || "Other"));
  const tracked = selling.filter((i) => i.par > 0);
  const out = tracked.filter((i) => i.left <= 0);
  const low = tracked.filter((i) => i.left > 0 && i.left < i.par);
  const onShelf = selling.reduce((n, i) => n + Math.max(i.left, 0), 0);

  const plan = useMemo(
    () =>
      makeRows && items
        ? buildPourPlan({
            rows: makeRows,
            stock: items,
            curingBySku: curingFromBatches(batches),
            targetBaits: target,
            notSelling,
            priority: priority
              .map((n) => makeOrders.find((o) => o.orderNumber === n))
              .filter((o): o is OpenOrder => Boolean(o)),
          })
        : null,
    [makeRows, items, batches, target, notSelling, priority, makeOrders]
  );

  const daily = stats?.daily || [];
  const today = daily[daily.length - 1];
  const yesterday = daily[daily.length - 2];

  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  })();
  const dateText = new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" });

  return (
    <main className="admin-bg min-h-screen px-4 py-10 text-white md:px-6">
      <section className="mx-auto max-w-7xl">
        <AdminNav current="/admin/today" title="TODAY" subtitle={`${greeting}, Ulrich. ${dateText}.`} />

        {error && <p className="mb-4 font-bold text-red-400">{error}</p>}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card
            label="TO PACK"
            value={orders ? fmt(toPack.length) : "…"}
            note="paid & dealer orders"
            tone={toPack.length ? "yellow" : "green"}
            href="/admin"
          />
          <Card
            label="NEEDS ATTENTION"
            value={orders ? fmt(overdue.length) : "…"}
            note="open 7+ days"
            tone={overdue.length ? "red" : "green"}
            href="/admin"
          />
          <Card
            label="OUT OF STOCK"
            value={items ? fmt(out.length) : "…"}
            note={items ? `${fmt(low.length)} below par · ${fmt(onShelf)} packs on shelf` : undefined}
            tone={out.length ? "red" : "green"}
            href="/admin/stock"
          />
          <Card
            label="WEBSITE TODAY"
            value={today ? fmt(today.visitors) : "…"}
            note={yesterday ? `visitors · yesterday ${fmt(yesterday.visitors)}` : "visitors"}
            tone="grey"
            href="/admin/stats"
          />
        </div>

        <div className="mt-6 rounded-3xl border border-yellow-500/30 bg-black/80 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-xl tracking-wider text-yellow-400">POUR TODAY</h2>
            {plan && plan.todayBaits > 0 && (
              <p className="text-sm font-bold text-gray-400">
                <span className="text-2xl font-black text-yellow-400">{fmt(plan.todayBaits)}</span> baits · {plan.todayPacks} packs · ≈{" "}
                {hoursFor(plan.todayBaits)}
              </p>
            )}
          </div>
          {!plan ? (
            <p className="mt-4 text-gray-500">Working it out…</p>
          ) : plan.today.length === 0 ? (
            <p className="mt-4 text-green-400">Nothing to pour. Orders are covered and the shelf is at PAR.</p>
          ) : (
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {plan.today.map((g, i) => (
                <li key={g.colour} className="rounded-2xl border border-white/10 p-4">
                  <p className="flex items-baseline justify-between gap-2">
                    <span className="font-black text-green-400">
                      <span className="text-gray-500">{i + 1}.</span> {g.colour}
                    </span>
                    <span className="text-sm font-black text-yellow-400">{g.baits} baits</span>
                  </p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {g.lines.map((l) => (
                      <li key={l.key} className="flex justify-between gap-2">
                        <span className="min-w-0 truncate text-gray-300">
                          {l.reason === "priority" && <span className="mr-1 text-orange-400">★</span>}
                          {l.reason === "order" && <span className="mr-1 text-yellow-400">●</span>}
                          {l.reason === "out" && <span className="mr-1 text-red-400">●</span>}
                          {l.name}
                        </span>
                        <span className="shrink-0 font-bold">{l.packs} pk</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
            {priority.length > 0 && (
              <span>
                <span className="text-orange-400">★</span> do first: {priority.join(", ")}
              </span>
            )}
            <span><span className="text-yellow-400">●</span> for an order</span>
            <span><span className="text-red-400">●</span> sold out</span>
            {plan && plan.laterPacks > 0 && <span>{plan.laterPacks} more packs waiting for tomorrow</span>}
          </p>
          <a href="/admin/make" className="mt-3 inline-block text-sm font-black tracking-wider text-yellow-400 hover:underline">
            OPEN TODAY&apos;S POUR LIST →
          </a>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-red-500/30 bg-black/80 p-6">
            <h2 className="text-xl tracking-wider text-red-400">ORDERS WAITING 7+ DAYS</h2>
            {!orders ? (
              <p className="mt-4 text-gray-500">Loading…</p>
            ) : overdue.length === 0 ? (
              <p className="mt-4 text-green-400">Nothing overdue. Nice.</p>
            ) : (
              <ul className="mt-4 divide-y divide-white/5">
                {overdue.slice(0, 8).map((o) => (
                  <li key={o.orderNumber}>
                    <a href="/admin" className="flex items-center justify-between gap-3 py-2 hover:text-green-400">
                      <span className="min-w-0">
                        <span className="font-black">{o.orderNumber}</span>
                        <span className="ml-2 text-sm text-gray-400">{o.customerName}</span>
                        <span className="block text-xs text-gray-500">
                          {o.paymentStatus || "No payment status"} · R{o.grandTotal}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full border border-red-500/50 px-3 py-1 text-xs font-black text-red-400">
                        {o.age} DAYS
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {awaiting.length > 0 && (
              <p className="mt-4 text-sm text-yellow-400">
                {awaiting.length} order{awaiting.length === 1 ? "" : "s"} still awaiting payment.
              </p>
            )}
          </div>

          <div className="rounded-3xl border border-yellow-500/30 bg-black/80 p-6">
            <h2 className="text-xl tracking-wider text-yellow-400">OUT OF STOCK</h2>
            {!items ? (
              <p className="mt-4 text-gray-500">Loading…</p>
            ) : out.length === 0 ? (
              <p className="mt-4 text-green-400">Everything with a par level is on the shelf.</p>
            ) : (
              <ul className="mt-4 grid gap-x-6 sm:grid-cols-2">
                {out.slice(0, 16).map((i) => {
                  const { colour } = shopColour(i.sku, i.colour);
                  return (
                    <li key={i.sku} className="flex justify-between gap-3 border-b border-white/5 py-2 text-sm">
                      <span className="min-w-0 truncate">
                        <span className="font-bold">{colour}</span>
                        <span className="ml-1 text-gray-500">{i.product}</span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-gray-500">par {i.par}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            {out.length > 16 && <p className="mt-3 text-sm text-gray-500">+ {out.length - 16} more on the Stock page</p>}
            <a href="/admin/make" className="mt-4 inline-block text-sm font-black tracking-wider text-yellow-400 hover:underline">
              SEE WHAT TO MAKE →
            </a>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Card
            label="WEBSITE SALES · 30 DAYS"
            value={stats ? `R${fmt(stats.totals.revenue)}` : "…"}
            note={stats ? `${stats.totals.ordersPaid} paid orders` : undefined}
            href="/admin/stats"
          />
          <Card
            label="VISITORS · 30 DAYS"
            value={stats ? fmt(stats.totals.visitors) : "…"}
            tone="grey"
            href="/admin/stats"
          />
          <div className="grid grid-cols-2 gap-3">
            {[
              ["📷 SCANNER", "/admin/scan"],
              ["🖼 ADD PHOTOS", "/admin/gallery"],
              ["🏷 LABELS", "/admin/labels"],
              ["MAKE LIST", "/admin/make"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="flex items-center justify-center rounded-2xl border border-green-500/40 bg-black/80 p-3 text-center text-xs font-black tracking-wider text-green-400 transition hover:bg-green-500 hover:text-black"
              >
                {label}
              </a>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
