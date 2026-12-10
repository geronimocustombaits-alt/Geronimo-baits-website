"use client";

import { useEffect, useState } from "react";
import AdminNav from "../AdminNav";

// Website stats: visitors, where they came from, what they clicked, shares,
// and how many visits turned into paid website orders.

type Row = { name: string; count: number; label?: string };
type Stats = {
  days: number;
  totals: {
    visitors: number;
    visits: number;
    views: number;
    ordersPlaced: number;
    ordersPaid: number;
    revenue: number;
    conversion: number;
    whatsapp: number;
    shares: number;
  };
  daily: { day: string; views: number; visitors: number; visits: number; orders: number }[];
  pages: Row[];
  sources: Row[];
  devices: Row[];
  events: Row[];
  ambassadors: Row[];
};

const RANGES = [
  { days: 1, label: "TODAY" },
  { days: 7, label: "7 DAYS" },
  { days: 30, label: "30 DAYS" },
  { days: 90, label: "90 DAYS" },
];

const PAGE_NAMES: Record<string, string> = {
  "/": "Homepage",
  "/baits": "Shop",
  "/gallery": "Hunt Gallery",
  "/remelt-zone": "Remelt Zone",
  "/payment-success": "Payment success",
  "/payment-cancelled": "Payment cancelled",
  "/terms": "Terms",
  "/returns": "Returns",
  "/privacy": "Privacy",
};

const fmt = (n: number) => n.toLocaleString("en-ZA");
const shortDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-green-500/30 bg-black/80 p-5">
      <p className="text-xs font-black tracking-[0.25em] text-gray-400">{label}</p>
      <p className="mt-2 text-4xl font-black text-white">{value}</p>
      {note && <p className="mt-1 text-sm text-gray-500">{note}</p>}
    </div>
  );
}

function Table({ title, rows, empty, nameOf }: { title: string; rows: Row[]; empty: string; nameOf?: (r: Row) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="rounded-3xl border border-green-500/30 bg-black/80 p-6">
      <h2 className="text-xl tracking-wider text-green-500">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-gray-500">{empty}</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {rows.slice(0, 12).map((row) => (
            <li key={row.name} className="relative overflow-hidden rounded-lg bg-zinc-900/60 px-3 py-2">
              <span
                className="absolute inset-y-0 left-0 bg-green-500/15"
                style={{ width: `${(row.count / max) * 100}%` }}
                aria-hidden="true"
              />
              <span className="relative flex justify-between gap-4 text-sm">
                <span className="truncate text-gray-200">{nameOf ? nameOf(row) : row.label || row.name}</span>
                <span className="font-black text-white">{fmt(row.count)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DailyChart({ daily }: { daily: Stats["daily"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...daily.map((d) => d.visitors));
  const point = hover !== null ? daily[hover] : null;
  const labelEvery = Math.ceil(daily.length / 8);

  return (
    <div className="rounded-3xl border border-green-500/30 bg-black/80 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl tracking-wider text-green-500">VISITORS PER DAY</h2>
        <p className="h-5 text-sm text-gray-300">
          {point
            ? `${shortDay(point.day)}: ${fmt(point.visitors)} visitors · ${fmt(point.views)} page views · ${point.orders} paid orders`
            : "Hover or tap a bar for details"}
        </p>
      </div>
      <div className="mt-6 flex h-48 items-end gap-[2px]" onMouseLeave={() => setHover(null)}>
        {daily.map((d, i) => (
          <button
            key={d.day}
            type="button"
            onMouseEnter={() => setHover(i)}
            onClick={() => setHover(i)}
            className="group flex h-full flex-1 items-end"
            aria-label={`${shortDay(d.day)}: ${d.visitors} visitors`}
          >
            <span
              className={`block w-full rounded-t-[4px] transition ${hover === i ? "bg-green-300" : "bg-green-500"}`}
              style={{ height: `${d.visitors ? Math.max((d.visitors / max) * 100, 2) : 0}%` }}
            />
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-[2px] border-t border-white/10 pt-2 text-[10px] text-gray-500">
        {daily.map((d, i) => (
          <span key={d.day} className="flex-1 text-center">
            {i % labelEvery === 0 ? shortDay(d.day) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function StatsPage() {
  const [days, setDays] = useState(7);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch(`/api/admin/stats?days=${days}`, { cache: "no-store" })
      .then((res) => res.json())
      .catch(() => ({ success: false, error: "Couldn't load stats" }))
      .then((data) => {
        if (!alive) return;
        if (!data.success) setError(data.error || "Couldn't load stats");
        else {
          setStats(data);
          setError("");
        }
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [days]);

  const t = stats?.totals;
  const funnel = stats
    ? [
        { label: "Visits", value: t!.visits },
        { label: "Added to cart", value: stats.events.find((e) => e.name === "add_to_cart")?.count || 0 },
        { label: "Pressed checkout", value: stats.events.find((e) => e.name === "checkout")?.count || 0 },
        { label: "Sent to PayFast", value: stats.events.find((e) => e.name === "order_placed")?.count || 0 },
        { label: "Paid orders", value: t!.ordersPaid },
      ]
    : [];

  return (
    <main className="admin-bg min-h-screen px-4 py-10 text-white md:px-6">
      <section className="mx-auto max-w-7xl">
        <AdminNav
          current="/admin/stats"
          title="WEBSITE STATS"
          subtitle="Anonymous counts from geronimobaits.co.za. Your own back office visits aren't counted."
        />

        <div className="mb-6 flex flex-wrap gap-2">
          {RANGES.map((range) => (
            <button
              key={range.days}
              type="button"
              onClick={() => {
                setLoading(true);
                setDays(range.days);
              }}
              className={`rounded-xl px-4 py-2 text-xs font-black tracking-wider transition ${
                days === range.days
                  ? "bg-green-500 text-black"
                  : "border border-green-500 bg-black text-green-500 hover:bg-green-500 hover:text-black"
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>

        {error && <p className="mb-6 font-bold text-red-400">{error}</p>}
        {loading && !stats && <p className="text-gray-400">Loading stats…</p>}

        {stats && t && (
          <div className={`space-y-6 transition ${loading ? "opacity-50" : ""}`}>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
              <Kpi label="VISITORS" value={fmt(t.visitors)} note={`${fmt(t.visits)} visits`} />
              <Kpi label="PAGE VIEWS" value={fmt(t.views)} />
              <Kpi label="PAID ORDERS" value={fmt(t.ordersPaid)} note={`${fmt(t.ordersPlaced)} placed`} />
              <Kpi label="WEBSITE SALES" value={`R${fmt(t.revenue)}`} />
              <Kpi label="CONVERSION" value={`${t.conversion}%`} note="visits → paid order" />
              <Kpi label="WHATSAPP · SHARES" value={`${fmt(t.whatsapp)} · ${fmt(t.shares)}`} />
            </div>

            {stats.daily.length > 1 && <DailyChart daily={stats.daily} />}

            <div className="rounded-3xl border border-green-500/30 bg-black/80 p-6">
              <h2 className="text-xl tracking-wider text-green-500">FROM VISIT TO ORDER</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-5">
                {funnel.map((step, i) => (
                  <div key={step.label} className="rounded-2xl bg-zinc-900/70 p-4 text-center">
                    <p className="text-3xl font-black">{fmt(step.value)}</p>
                    <p className="mt-1 text-xs font-bold tracking-wider text-gray-400">{step.label.toUpperCase()}</p>
                    {i > 0 && funnel[i - 1].value > 0 && (
                      <p className="mt-1 text-xs text-green-400">
                        {Math.round((step.value / funnel[i - 1].value) * 100)}% of previous
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Table title="WHERE VISITORS COME FROM" rows={stats.sources} empty="No visits yet in this period." />
              <Table title="CLICKS & ACTIONS" rows={stats.events} empty="No clicks recorded yet." />
              <Table
                title="TOP PAGES"
                rows={stats.pages}
                empty="No page views yet."
                nameOf={(r) => PAGE_NAMES[r.name] || r.name}
              />
              <div className="space-y-6">
                <Table title="DEVICES" rows={stats.devices} empty="No visits yet." />
                <Table
                  title="AMBASSADOR LINKS"
                  rows={stats.ambassadors}
                  empty="No visits from ambassador links yet. Give ambassadors a link like geronimobaits.co.za/?ref=THEIRCODE"
                />
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-black/70 p-6 text-sm text-gray-400">
              <p className="font-black tracking-wider text-gray-200">TRACKING LINKS</p>
              <p className="mt-2">
                Add a tag to any link you post so it shows up under “Where visitors come from”:
              </p>
              <ul className="mt-2 space-y-1 font-mono text-xs text-green-400">
                <li>geronimobaits.co.za/?s=facebook</li>
                <li>geronimobaits.co.za/?s=instagram</li>
                <li>geronimobaits.co.za/baits?s=whatsapp-group</li>
                <li>geronimobaits.co.za/?ref=JJ01 (ambassador code, also fills it in at checkout)</li>
              </ul>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
