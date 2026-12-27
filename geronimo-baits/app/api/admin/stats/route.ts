import { NextResponse } from "next/server";
import { dayKey, EVENT_LABELS, saDate, statsDb } from "@/lib/stats";
import { fetchOrderRows, toAmount } from "@/lib/ordersSheet";
import { isAdminRequest } from "@/lib/adminAuth";

// Back office Stats: totals and daily numbers for the last N days.
// Only reachable when logged in (proxy.ts guards /api/admin/*).

type Counts = Record<string, number>;

function lastDays(days: number): string[] {
  const out: string[] = [];
  const now = Date.now();
  for (let i = days - 1; i >= 0; i--) out.push(saDate(new Date(now - i * 86400000)));
  return out;
}

const add = (into: Counts, from: Record<string, unknown> | null) => {
  for (const [key, value] of Object.entries(from || {})) into[key] = (into[key] || 0) + (Number(value) || 0);
};

const sorted = (counts: Counts) =>
  Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

// "10/12/2026 07:49:05" or "2026-12-10" → "2026-12-10"
function orderDay(value: string): string {
  const v = value.trim();
  const dmy = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return v.slice(0, 10);
}

async function websiteOrders(days: string[]) {
  const first = days[0];
  const byDay: Counts = {};
  let placed = 0;
  let paid = 0;
  let revenue = 0;
  try {
    const rows = await fetchOrderRows();
    for (const row of rows.slice(1)) {
      const number = String(row[0] || "").trim();
      if (!number.startsWith("GB-")) continue; // website orders only
      const day = orderDay(String(row[1] || ""));
      if (day < first) continue;
      placed++;
      if (String(row[11] || "").trim().toLowerCase().startsWith("paid")) {
        paid++;
        revenue += toAmount(row[9]);
        byDay[day] = (byDay[day] || 0) + 1;
      }
    }
  } catch (error) {
    console.error("STATS: could not read orders:", error);
  }
  return { placed, paid, revenue: Math.round(revenue * 100) / 100, byDay };
}

export async function GET(req: Request) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ success: false, error: "Not logged in" }, { status: 401 });
  }

  const db = statsDb();
  if (!db) {
    return NextResponse.json(
      { success: false, error: "Stats database isn't connected (KV_REST_API_URL / KV_REST_API_TOKEN missing in Vercel)." },
      { status: 500 }
    );
  }

  const requested = Number(new URL(req.url).searchParams.get("days")) || 30;
  const days = lastDays(Math.min(Math.max(requested, 1), 365));

  const pipe = db.pipeline();
  for (const day of days) {
    pipe.get(dayKey(day, "pv"));
    pipe.pfcount(dayKey(day, "uv"));
    pipe.get(dayKey(day, "visits"));
    pipe.hgetall(dayKey(day, "pages"));
    pipe.hgetall(dayKey(day, "src"));
    pipe.hgetall(dayKey(day, "dev"));
    pipe.hgetall(dayKey(day, "ev"));
    pipe.hgetall(dayKey(day, "amb"));
  }
  const [results, orders] = await Promise.all([pipe.exec(), websiteOrders(days)]);

  const pages: Counts = {};
  const sources: Counts = {};
  const devices: Counts = {};
  const events: Counts = {};
  const ambassadors: Counts = {};
  const daily: { day: string; views: number; visitors: number; visits: number; orders: number }[] = [];
  let views = 0;
  let visits = 0;

  days.forEach((day, i) => {
    const r = results.slice(i * 8, i * 8 + 8) as unknown[];
    const dayViews = Number(r[0]) || 0;
    const dayVisitors = Number(r[1]) || 0;
    const dayVisits = Number(r[2]) || 0;
    views += dayViews;
    visits += dayVisits;
    add(pages, r[3] as Record<string, unknown>);
    add(sources, r[4] as Record<string, unknown>);
    add(devices, r[5] as Record<string, unknown>);
    add(events, r[6] as Record<string, unknown>);
    add(ambassadors, r[7] as Record<string, unknown>);
    daily.push({ day, views: dayViews, visitors: dayVisitors, visits: dayVisits, orders: orders.byDay[day] || 0 });
  });

  // Unique visitors across the whole period (counts each person once per day).
  const visitors = daily.reduce((sum, d) => sum + d.visitors, 0);

  return NextResponse.json({
    success: true,
    days: days.length,
    totals: {
      visitors,
      visits,
      views,
      ordersPlaced: orders.placed,
      ordersPaid: orders.paid,
      revenue: orders.revenue,
      conversion: visits ? Math.round((orders.paid / visits) * 1000) / 10 : 0,
      whatsapp: (events.whatsapp || 0) + (events.stockist_enquiry || 0) + (events.send_catch || 0),
      shares:
        (events.share_native || 0) + (events.share_whatsapp || 0) + (events.share_facebook || 0) + (events.share_copy || 0),
    },
    daily,
    pages: sorted(pages),
    sources: sorted(sources),
    devices: sorted(devices),
    events: sorted(events).map((e) => ({ ...e, label: EVENT_LABELS[e.name] || e.name })),
    ambassadors: sorted(ambassadors),
  });
}
