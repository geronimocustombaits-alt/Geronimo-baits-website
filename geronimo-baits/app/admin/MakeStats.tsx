"use client";

import { useEffect, useState } from "react";
import { sheetAction } from "@/lib/sheetAction";

// The MAKE page's stat strip (open orders, colours short, packs curing, packs
// to make, baits to pour), loading its own data so other pages can show it.
// Same sums as app/admin/make/page.tsx.

type Row = { sku: string; short: number; baitsPerPack: number };
type Batch = { sku: string; baits: number; status: string; packs: number };

type Totals = { orders: number; short: number; curing: number; curingForOrders: number; packs: number; baits: number };

export default function MakeStats() {
  const [t, setT] = useState<Totals | null>(null);

  useEffect(() => {
    Promise.all([
      sheetAction<{ rows: Row[]; openOrders: unknown[] }>("getMakeList"),
      sheetAction<{ batches: Batch[] }>("getBatches"),
    ]).then(([data, prod]) => {
      const curingBySku: Record<string, number> = {};
      (prod.success ? prod.batches || [] : []).forEach((b) => {
        if (b.status === "Packed") return;
        const per = Number((String(b.sku).match(/-(\d+)$/) || [])[1]) || 0;
        if (!per) return;
        const packs = Math.max(Math.floor(b.baits / per) - (b.packs || 0), 0);
        const key = String(b.sku).toUpperCase();
        curingBySku[key] = (curingBySku[key] || 0) + packs;
      });
      const short = (data.success ? data.rows || [] : []).filter((r) => r.short > 0);
      let packs = 0;
      let baits = 0;
      let curingForOrders = 0;
      short.forEach((r) => {
        const curing = r.sku ? curingBySku[r.sku.toUpperCase()] || 0 : 0;
        const make = Math.max(r.short - curing, 0);
        packs += make;
        baits += make * (r.baitsPerPack || 0);
        curingForOrders += Math.min(curing, r.short);
      });
      setT({
        orders: data.success ? (data.openOrders || []).length : 0,
        short: short.length,
        curing: Object.values(curingBySku).reduce((s, n) => s + n, 0),
        curingForOrders,
        packs,
        baits,
      });
    });
  }, []);

  const v = (n: number | undefined) => (t ? n ?? 0 : "…");
  return (
    <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-5">
      <Stat label="OPEN ORDERS" value={v(t?.orders)} />
      <Stat label="COLOURS SHORT" value={v(t?.short)} tone={t?.short ? "yellow" : "grey"} />
      <Stat
        label="PACKS CURING"
        value={v(t?.curing)}
        tone={t?.curing ? "green" : "grey"}
        note={t?.curing ? `${t.curingForOrders} of them for open orders` : undefined}
      />
      <Stat label="PACKS TO MAKE" value={v(t?.packs)} tone={t?.packs ? "yellow" : "grey"} />
      <Stat label="BAITS TO POUR" value={v(t?.baits)} />
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "green",
  note,
}: {
  label: string;
  value: string | number;
  tone?: "green" | "yellow" | "grey";
  note?: string;
}) {
  const colour = { green: "text-green-500", yellow: "text-yellow-400", grey: "text-gray-500" }[tone];
  return (
    <div className="rounded-3xl border border-green-500/20 bg-black/70 p-5">
      <p className="text-xs font-bold text-gray-400">{label}</p>
      <h2 className={`mt-3 text-2xl font-black md:text-3xl ${colour}`}>{value}</h2>
      {note && <p className="mt-1 text-xs font-bold text-gray-500">{note}</p>}
    </div>
  );
}
