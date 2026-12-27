"use client";

import { useEffect, useMemo, useState } from "react";
import AdminNav from "../AdminNav";
import { sheetAction } from "@/lib/sheetAction";
import { buildPourPlan, hoursFor, roundUpToPour, readTarget, readPriority, savePriority, TARGET_KEY, BAITS_PER_HOUR } from "@/lib/pourPlan";

// What to make for open orders: every bait on orders that aren't packed yet,
// against what's on the shelf. "Make" = packs short.
// PER ORDER: the shelf and curing packs go to the oldest order first, so each
// order shows what's ready for it and what still has to be poured. Packs
// already sent on a part-sent dealer order aren't counted.

type Row = {
  sku: string;
  label: string;
  product: string;
  tracked: boolean;
  custom: boolean;
  needed: number;
  left: number;
  short: number;
  baitsPerPack: number;
  baitsToPour: number;
  orders: string[];
  curing?: number; // packs still to come out of open Production batches
  make?: number; // packs still to pour once curing is counted
};
type Batch = { sku: string; baits: number; status: string; packs: number };
type StockItem = { sku: string; colour: string; product: string; par: number; left: number };
// TO PAR: packs to make so that, after every open order is packed, the shelf
// is back at the PAR level set on the Inventory tab
type ParRow = {
  sku: string;
  product: string;
  colour: string;
  par: number;
  shelf: number;
  forOrders: number;
  curing: number;
  short: number; // packs really needed
  make: number; // short, rounded up to full pours
  baits: number;
};
type OrderLine = { sku: string; label: string; qty: number };
type OpenOrder = {
  orderNumber: string;
  customer: string;
  paymentStatus: string;
  orderStatus?: string;
  date?: string;
  lines?: OrderLine[];
};
type PlannedLine = OrderLine & { shelf: number; curing: number; make: number; baits: number; custom: boolean; tracked: boolean };

// "2026-10-29" or "11/11/2026 13:15" → sortable "2026-11-11 13:15"
function sortableDate(value = "") {
  const v = String(value).trim();
  const uk = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(.*)$/);
  if (uk) return `${uk[3]}-${uk[2].padStart(2, "0")}-${uk[1].padStart(2, "0")}${uk[4]}`;
  return v;
}
const packSizeOf = (sku: string) => Number((String(sku).match(/-(\d+)$/) || [])[1]) || 0;

export default function MakePage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [openOrders, setOpenOrders] = useState<OpenOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCovered, setShowCovered] = useState(false);
  const [view, setView] = useState<"today" | "bait" | "colour" | "order" | "par">("today");
  const [target, setTarget] = useState(180);
  const [notSelling, setNotSelling] = useState<string[]>([]);
  const [showLater, setShowLater] = useState(false);
  const [priority, setPriority] = useState<string[]>([]);
  const [stock, setStock] = useState<StockItem[]>([]);
  const [curingBySku, setCuringBySku] = useState<Record<string, number>>({});
  const [curingTotal, setCuringTotal] = useState(0); // all packs to come from open batches

  async function load() {
    setLoading(true);
    const [data, prod, inv] = await Promise.all([
      sheetAction<{ rows: Row[]; openOrders: OpenOrder[] }>("getMakeList"),
      sheetAction<{ batches: Batch[] }>("getBatches"),
      fetch("/api/admin/inventory", { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => ({ success: false })) as Promise<{ success?: boolean; items?: StockItem[] }>,
    ]);
    setStock(inv.success ? inv.items || [] : []);
    if (!data.success) setError(data.error || "Couldn't load the make list");
    else {
      // Packs still curing / being packed in open batches, per SKU
      const curingBySku: Record<string, number> = {};
      (prod.success ? prod.batches || [] : []).forEach((b) => {
        if (b.status === "Packed") return;
        const per = Number((String(b.sku).match(/-(\d+)$/) || [])[1]) || 0;
        if (!per) return;
        const packs = Math.max(Math.floor(b.baits / per) - (b.packs || 0), 0);
        const key = String(b.sku).toUpperCase();
        curingBySku[key] = (curingBySku[key] || 0) + packs;
      });
      setCuringTotal(Object.values(curingBySku).reduce((t, n) => t + n, 0));
      setCuringBySku(curingBySku);
      setRows(
        (data.rows || []).map((r) => {
          const curing = r.sku ? curingBySku[r.sku.toUpperCase()] || 0 : 0;
          const make = Math.max(r.short - curing, 0);
          return { ...r, curing, make, baitsToPour: make * (r.baitsPerPack || 0) };
        })
      );
      setOpenOrders(data.openOrders || []);
      setError("");
    }
    setLoading(false);
  }

  useEffect(() => {
    Promise.resolve().then(() => {
      setTarget(readTarget());
      setPriority(readPriority());
      try {
        const saved = JSON.parse(localStorage.getItem("gb_stock_not_selling") || "[]");
        setNotSelling(Array.isArray(saved) ? saved : []);
      } catch {
        /* storage unavailable */
      }
    });
    load();
  }, []);

  // Same switch as "Lures I'm selling" on the Stock page (shared on this device)
  function toggleSelling(product: string) {
    setNotSelling((current) => {
      const next = current.includes(product) ? current.filter((p) => p !== product) : [...current, product];
      try {
        localStorage.setItem("gb_stock_not_selling", JSON.stringify(next));
      } catch {
        // not remembered on this device, but still applied until you leave the page
      }
      return next;
    });
  }
  const productTypes = useMemo(
    () => [...new Set(stock.filter((i) => i.par > 0 && !/-CC-/i.test(i.sku)).map((i) => i.product || "Other"))],
    [stock]
  );

  function changePriority(list: string[]) {
    setPriority(list);
    savePriority(list);
  }

  function saveTarget(n: number) {
    setTarget(n);
    try {
      localStorage.setItem(TARGET_KEY, String(n));
    } catch {
      /* storage unavailable */
    }
  }

  const short = rows.filter((r) => r.short > 0);
  const covered = rows.filter((r) => r.short === 0);
  const totals = useMemo(
    () => ({
      packs: short.reduce((s, r) => s + (r.make ?? r.short), 0),
      baits: short.reduce((s, r) => s + r.baitsToPour, 0),
      curing: short.reduce((s, r) => s + Math.min(r.curing || 0, r.short), 0),
    }),
    [short]
  );
  // Per colour: everything that pours from the same mix, across all baits
  const byColour = useMemo(() => {
    const groups = new Map<string, { colour: string; packs: number; baits: number; rows: Row[] }>();
    short.forEach((r) => {
      const colour = colourOf(r);
      const g = groups.get(colour) || { colour, packs: 0, baits: 0, rows: [] };
      g.packs += r.make ?? r.short;
      g.baits += r.baitsToPour;
      g.rows.push(r);
      groups.set(colour, g);
    });
    return [...groups.values()].sort((a, b) => b.baits - a.baits || b.packs - a.packs || a.colour.localeCompare(b.colour));
  }, [short]);
  // To par: PAR + what open orders still need − shelf − curing, per SKU, grouped by colour
  const parRows = useMemo(() => {
    const neededBySku: Record<string, number> = {};
    rows.forEach((r) => {
      if (r.sku) neededBySku[r.sku.toUpperCase()] = (neededBySku[r.sku.toUpperCase()] || 0) + r.needed;
    });
    return stock
      .filter((i) => i.par > 0 && !/-CC-/i.test(i.sku))
      .map((i): ParRow => {
        const key = i.sku.toUpperCase();
        const shelf = Math.max(i.left, 0);
        const forOrders = neededBySku[key] || 0;
        const curing = curingBySku[key] || 0;
        // Lures switched off: no shelf stock wanted, but open orders still get made
        const par = notSelling.includes(i.product || "Other") ? 0 : i.par;
        const shortBy = Math.max(par + forOrders - shelf - curing, 0);
        const make = roundUpToPour(i.sku, shortBy);
        return {
          sku: i.sku,
          product: String(i.product || "").replace(/\s+"/g, '"').trim(),
          colour: i.colour || "Other",
          par,
          shelf,
          forOrders,
          curing,
          short: shortBy,
          make,
          baits: make * packSizeOf(i.sku),
        };
      })
      .filter((r) => r.make > 0);
  }, [stock, rows, curingBySku, notSelling]);
  const byParColour = useMemo(() => {
    const groups = new Map<string, { colour: string; packs: number; baits: number; rows: ParRow[] }>();
    parRows.forEach((r) => {
      const g = groups.get(r.colour) || { colour: r.colour, packs: 0, baits: 0, rows: [] };
      g.packs += r.make;
      g.baits += r.baits;
      g.rows.push(r);
      groups.set(r.colour, g);
    });
    groups.forEach((g) => g.rows.sort((a, b) => b.make - a.make || a.product.localeCompare(b.product)));
    return [...groups.values()].sort((a, b) => b.baits - a.baits || b.packs - a.packs || a.colour.localeCompare(b.colour));
  }, [parRows]);
  const parTotals = useMemo(() => {
    let packs = 0,
      baits = 0,
      curing = 0,
      forOrders = 0;
    parRows.forEach((r) => {
      packs += r.make;
      baits += r.baits;
      curing += r.curing;
      // Packs that go straight out on open orders; the rest refill the shelf
      forOrders += Math.min(r.make, Math.max(r.forOrders - r.shelf - r.curing, 0));
    });
    return { packs, baits, curing, forOrders, forShelf: packs - forOrders };
  }, [parRows]);

  // Per order: shelf, then curing packs, go to the oldest order first
  const byOrder = useMemo(() => {
    const shelf: Record<string, number> = {};
    const tracked = new Set<string>();
    rows.forEach((r) => {
      if (!r.sku) return;
      shelf[r.sku] = Math.max(r.left, 0);
      if (r.tracked) tracked.add(r.sku);
    });
    const curing = { ...curingBySku };
    return [...openOrders]
      .sort((a, b) => sortableDate(a.date).localeCompare(sortableDate(b.date)))
      .map((o) => {
        const lines: PlannedLine[] = (o.lines || []).map((l) => {
          const custom = /-CC-/.test(l.sku);
          const isTracked = Boolean(l.sku) && tracked.has(l.sku) && !custom;
          let rest = l.qty;
          const fromShelf = isTracked ? Math.min(rest, shelf[l.sku] || 0) : 0;
          if (isTracked) shelf[l.sku] -= fromShelf;
          rest -= fromShelf;
          const fromCuring = isTracked ? Math.min(rest, curing[l.sku] || 0) : 0;
          if (isTracked) curing[l.sku] = (curing[l.sku] || 0) - fromCuring;
          rest -= fromCuring;
          return { ...l, shelf: fromShelf, curing: fromCuring, make: rest, baits: rest * packSizeOf(l.sku), custom, tracked: isTracked };
        });
        const make = lines.reduce((t, l) => t + l.make, 0);
        return {
          ...o,
          planned: lines,
          packs: lines.reduce((t, l) => t + l.qty, 0),
          make,
          curing: lines.reduce((t, l) => t + l.curing, 0),
          baits: lines.reduce((t, l) => t + l.baits, 0),
        };
      });
  }, [rows, openOrders, curingBySku]);
  const plan = useMemo(
    () =>
      buildPourPlan({
        rows,
        stock,
        curingBySku,
        targetBaits: target,
        notSelling,
        priority: priority
          .map((n) => openOrders.find((o) => o.orderNumber === n))
          .filter((o): o is OpenOrder => Boolean(o)),
      }),
    [rows, stock, curingBySku, target, notSelling, priority, openOrders]
  );
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({});

  const customerFor = (orderNumber: string) => openOrders.find((o) => o.orderNumber === orderNumber)?.customer || "";

  return (
    <main className="admin-bg min-h-screen px-4 py-10 text-white md:px-6">
      <section className="mx-auto max-w-7xl">
        <AdminNav current="/admin/make" title="MAKE FOR ORDERS" subtitle="What to pour so every open order can be packed." />

        {view === "par" ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          <Stat label="BAITS BELOW PAR" value={parRows.length} tone={parRows.length ? "yellow" : "grey"} note="bait + colour lines" />
          <Stat label="COLOURS TO MIX" value={byParColour.length} tone={byParColour.length ? "yellow" : "grey"} />
          <Stat label="PACKS CURING" value={parTotals.curing} tone={parTotals.curing ? "green" : "grey"} note="already counted" />
          <Stat
            label="PACKS TO PAR"
            value={parTotals.packs}
            tone={parTotals.packs ? "yellow" : "grey"}
            note={parTotals.packs ? `${parTotals.forOrders} for orders · ${parTotals.forShelf} for the shelf` : undefined}
          />
          <Stat
            label="BAITS TO POUR"
            value={parTotals.baits}
            note={parTotals.baits ? `about ${hoursFor(parTotals.baits)} of pouring` : undefined}
          />
        </div>
        ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          <Stat label="OPEN ORDERS" value={openOrders.length} />
          <Stat label="COLOURS SHORT" value={short.length} tone={short.length ? "yellow" : "grey"} />
          <Stat
            label="PACKS CURING"
            value={curingTotal}
            tone={curingTotal ? "green" : "grey"}
            note={curingTotal ? `${totals.curing} of them for open orders` : undefined}
          />
          <Stat label="PACKS TO MAKE" value={totals.packs} tone={totals.packs ? "yellow" : "grey"} />
          <Stat label="BAITS TO POUR" value={totals.baits} />
        </div>
        )}

        <div className="mt-8 rounded-3xl border border-green-500/20 bg-black/70 p-4 md:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-black">TO MAKE</h2>
              <div className="flex rounded-xl border border-green-500/40 p-1 text-xs font-bold">
                {(
                  [
                    ["today", "TODAY"],
                    ["bait", "PER BAIT"],
                    ["colour", "PER COLOUR"],
                    ["order", "PER ORDER"],
                    ["par", "TO PAR"],
                  ] as const
                ).map(([key, text]) => (
                  <button
                    key={key}
                    onClick={() => setView(key)}
                    className={`rounded-lg px-3 py-1.5 ${view === key ? "bg-green-500 text-black" : "text-green-500 hover:bg-green-500/10"}`}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={load}
              className="rounded-xl border border-green-500 px-4 py-2 text-sm font-bold text-green-500 hover:bg-green-500 hover:text-black"
            >
              REFRESH
            </button>
          </div>

          {error && <p className="mb-5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-400">{error}</p>}

          {loading ? (
            <p className="p-8 text-center text-gray-400">Working it out...</p>
          ) : view === "today" ? (
            <TodayPlan
              key={target}
              plan={plan}
              openOrders={openOrders}
              priority={priority}
              onPriority={changePriority}
              target={target}
              onTarget={saveTarget}
              showLater={showLater}
              onToggleLater={() => setShowLater((v) => !v)}
            />
          ) : view === "order" ? (
            byOrder.length === 0 ? (
              <p className="p-8 text-center text-gray-400">No open orders.</p>
            ) : (
              <div className="space-y-4">
                <p className="text-xs font-bold text-gray-500">
                  Oldest order first. Shelf and curing packs go to the oldest order first.
                </p>
                {byOrder.map((o) => {
                  const isOpen = openCards[o.orderNumber] ?? o.make > 0;
                  return (
                    <div key={o.orderNumber} className="rounded-2xl border border-green-500/20 bg-black">
                      <button
                        onClick={() => setOpenCards((c) => ({ ...c, [o.orderNumber]: !isOpen }))}
                        className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left"
                      >
                        <div className="min-w-0">
                          <p className="text-lg font-black">
                            {o.orderNumber} <span className="text-green-400">· {o.customer || "—"}</span>
                          </p>
                          <p className="text-xs font-bold text-gray-500">
                            {o.date || ""}
                            {o.paymentStatus ? ` · ${o.paymentStatus}` : ""}
                            {o.orderStatus ? ` · ${o.orderStatus}` : ""}
                            {` · ${o.packs} pack${o.packs === 1 ? "" : "s"} to send`}
                          </p>
                        </div>
                        <div className="flex items-center gap-4 text-right">
                          {o.make > 0 ? (
                            <div>
                              <p className="text-2xl font-black leading-none text-yellow-400">{o.make}</p>
                              <p className="text-xs font-bold text-gray-400">
                                packs to make{o.baits ? ` · ${o.baits} baits` : ""}
                              </p>
                            </div>
                          ) : o.curing > 0 ? (
                            <p className="font-black text-green-400">✔ ready once {o.curing} curing pack(s) are packed</p>
                          ) : (
                            <p className="font-black text-green-500">✔ all on the shelf</p>
                          )}
                          <span className="text-gray-500">{isOpen ? "▾" : "▸"}</span>
                        </div>
                      </button>
                      {isOpen && (
                        <div className="overflow-x-auto border-t border-white/5 px-4 pb-4">
                          <table className="w-full min-w-[600px] text-left text-sm">
                            <thead className="text-xs text-gray-500">
                              <tr>
                                <th className="py-2 pr-3">BAIT</th>
                                <th className="py-2 pr-3 text-right">ON ORDER</th>
                                <th className="py-2 pr-3 text-right">FROM SHELF</th>
                                <th className="py-2 pr-3 text-right">CURING</th>
                                <th className="py-2 pr-3 text-right">MAKE (PACKS)</th>
                                <th className="py-2 text-right">BAITS TO POUR</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {[...o.planned]
                                .sort((a, b) => b.make - a.make)
                                .map((l, i) => (
                                  <tr key={`${l.sku}-${i}`} className={l.make === 0 ? "text-gray-500" : ""}>
                                    <td className="py-2 pr-3">
                                      <p className={`font-bold ${l.make === 0 ? "text-gray-400" : ""}`}>{l.label}</p>
                                      <p className="text-xs text-gray-500">
                                        {l.sku || "no SKU"}
                                        {(l.custom || !l.tracked) && (
                                          <span className="ml-2 rounded bg-yellow-500/15 px-1.5 py-0.5 font-bold text-yellow-400">
                                            {l.custom ? "CUSTOM" : "NOT TRACKED"}
                                          </span>
                                        )}
                                      </p>
                                    </td>
                                    <td className="py-2 pr-3 text-right">{l.qty}</td>
                                    <td className="py-2 pr-3 text-right">{l.shelf || "–"}</td>
                                    <td className="py-2 pr-3 text-right font-bold text-green-400">{l.curing || "–"}</td>
                                    <td className={`py-2 pr-3 text-right text-lg font-black ${l.make ? "text-yellow-400" : "text-green-500"}`}>
                                      {l.make || "✔"}
                                    </td>
                                    <td className="py-2 text-right font-bold">{l.baits || "–"}</td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : view === "par" ? (
            <div>
              {productTypes.length > 0 && (
                <div className="mb-5 rounded-2xl border border-white/10 p-4">
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-black tracking-wider">LURES I&apos;M SELLING</h3>
                    <p className="text-xs text-gray-400">Switched-off lures aren&apos;t topped up to PAR. Open orders for them still show.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {productTypes.map((p) => {
                      const on = !notSelling.includes(p);
                      return (
                        <button
                          key={p}
                          onClick={() => toggleSelling(p)}
                          aria-pressed={on}
                          className={`rounded-full border px-4 py-2 text-xs font-black transition ${
                            on ? "border-green-500 bg-green-500 text-black" : "border-white/15 text-gray-500 line-through hover:border-green-500/50"
                          }`}
                        >
                          {on ? "✓ " : ""}
                          {p.replace(/\s+/g, " ").trim()}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {stock.length === 0 ? (
              <p className="p-8 text-center text-gray-400">Couldn&apos;t read the Inventory tab. Press Refresh to try again.</p>
            ) : byParColour.length === 0 ? (
              <p className="p-8 text-center text-gray-400">Everything is at PAR, open orders included. ✔</p>
            ) : (
              <div>
                <p className="mb-4 text-sm text-gray-400">
                  Make <span className="font-black text-yellow-400">{parTotals.packs} packs</span> ·{" "}
                  <span className="font-black text-yellow-400">{parTotals.baits} baits</span> so every open order is filled and the
                  shelf is back at PAR. Rounded up to full pours: stickbaits and coreshots in 3s, the rest in 2s. Curing packs are
                  already counted. Custom colours, baits with no PAR and lures you&apos;ve
                  switched off aren&apos;t topped up.
                </p>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {byParColour.map((g) => (
                    <div key={g.colour} className="rounded-2xl border border-green-500/20 bg-black p-4">
                      <div className="mb-3 flex items-baseline justify-between gap-3">
                        <h3 className="text-xl font-black text-green-400 md:text-2xl">{g.colour}</h3>
                        <span className="text-right text-xs font-bold text-gray-400">
                          <span className="text-lg font-black text-yellow-400">{g.baits || "–"}</span> baits · {g.packs} packs
                        </span>
                      </div>
                      <ul className="divide-y divide-white/5">
                        {g.rows.map((r) => (
                          <li key={r.sku} className="flex items-center justify-between gap-3 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold">{r.product || r.sku}</p>
                              <p className="truncate text-xs text-gray-500">
                                {r.sku} · par {r.par} · shelf {r.shelf}
                                {r.forOrders > 0 && ` · orders ${r.forOrders}`}
                                {r.make > r.short && ` · needs ${r.short}`}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-lg font-black text-yellow-400">{r.make} packs</p>
                              {r.curing > 0 && <p className="text-xs font-bold text-green-400">{r.curing} curing</p>}
                              <p className="text-xs font-bold text-gray-400">{r.baits ? `${r.baits} baits` : "–"}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
              )}
            </div>
          ) : short.length === 0 ? (
            <p className="rounded-2xl border border-green-500/30 bg-green-500/5 p-8 text-center font-bold text-green-400">
              ✔ Everything on open orders is on the shelf.
            </p>
          ) : view === "colour" ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {byColour.map((g) => (
                <div key={g.colour} className="rounded-2xl border border-green-500/20 bg-black p-4">
                  <div className="mb-3 flex items-baseline justify-between gap-3">
                    <h3 className="text-xl font-black text-green-400 md:text-2xl">{g.colour}</h3>
                    <span className="text-right text-xs font-bold text-gray-400">
                      <span className="text-lg font-black text-yellow-400">{g.baits || "–"}</span> baits · {g.packs} packs
                    </span>
                  </div>
                  <ul className="divide-y divide-white/5">
                    {g.rows.map((r) => (
                      <li key={r.sku || r.label} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{r.tracked ? r.product : r.label}</p>
                          <p className="truncate text-xs text-gray-500">
                            {r.sku || "no SKU"}
                            {r.orders.length > 0 && ` · ${r.orders.join(", ")}`}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-lg font-black text-yellow-400">{r.make ?? r.short} packs</p>
                          {(r.curing || 0) > 0 && <p className="text-xs font-bold text-green-400">{r.curing} curing</p>}
                          <p className="text-xs font-bold text-gray-400">{r.baitsToPour ? `${r.baitsToPour} baits` : "–"}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="text-xs text-gray-500">
                  <tr>
                    <th className="py-2 pr-3">BAIT</th>
                    <th className="py-2 pr-3 text-right">NEEDED</th>
                    <th className="py-2 pr-3 text-right">ON SHELF</th>
                    <th className="py-2 pr-3 text-right">CURING</th>
                    <th className="py-2 pr-3 text-right">MAKE (PACKS)</th>
                    <th className="py-2 pr-3 text-right">BAITS TO POUR</th>
                    <th className="py-2">FOR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {short.map((r) => (
                    <tr key={r.sku || r.label}>
                      <td className="py-3 pr-3">
                        <p className="font-bold">{r.label}</p>
                        <p className="text-xs text-gray-500">
                          {r.sku || "no SKU"}
                          {(r.custom || !r.tracked) && (
                            <span className="ml-2 rounded bg-yellow-500/15 px-1.5 py-0.5 font-bold text-yellow-400">
                              {r.custom ? "CUSTOM" : "NOT TRACKED"}
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-right">{r.needed}</td>
                      <td className="py-3 pr-3 text-right text-gray-400">{r.tracked ? Math.max(r.left, 0) : "–"}</td>
                      <td className="py-3 pr-3 text-right font-bold text-green-400">{r.curing || "–"}</td>
                      <td className={`py-3 pr-3 text-right text-xl font-black ${(r.make ?? r.short) ? "text-yellow-400" : "text-green-500"}`}>
                        {(r.make ?? r.short) || "✔"}
                      </td>
                      <td className="py-3 pr-3 text-right font-bold">{r.baitsToPour || "–"}</td>
                      <td className="py-3 text-xs text-gray-400">
                        {r.orders.map((o) => (
                          <span key={o} className="mr-2 inline-block">
                            {o}
                            {customerFor(o) ? ` · ${customerFor(o)}` : ""}
                          </span>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {view !== "par" && view !== "today" && covered.length > 0 && (
            <div className="mt-6">
              <button onClick={() => setShowCovered((v) => !v)} className="text-xs font-bold text-gray-400">
                {showCovered ? "▾" : "▸"} {covered.length} bait(s) on open orders already covered by the shelf
              </button>
              {showCovered && (
                <ul className="mt-3 grid gap-2 md:grid-cols-2">
                  {covered.map((r) => (
                    <li key={r.sku || r.label} className="flex justify-between rounded-xl border border-white/5 px-4 py-2 text-sm">
                      <span>{r.label}</span>
                      <span className="text-green-500">
                        need {r.needed} · have {r.left}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

const REASON = {
  priority: { text: "DO FIRST", cls: "bg-orange-500/20 text-orange-300" },
  order: { text: "ORDER", cls: "bg-yellow-500/15 text-yellow-400" },
  out: { text: "SOLD OUT", cls: "bg-red-500/15 text-red-400" },
  par: { text: "TO PAR", cls: "bg-green-500/10 text-green-400" },
} as const;

function TodayPlan({
  plan,
  target,
  onTarget,
  showLater,
  onToggleLater,
  openOrders,
  priority,
  onPriority,
}: {
  openOrders: OpenOrder[];
  priority: string[];
  onPriority: (list: string[]) => void;
  plan: ReturnType<typeof buildPourPlan>;
  target: number;
  onTarget: (n: number) => void;
  showLater: boolean;
  onToggleLater: () => void;
}) {
  const [draft, setDraft] = useState(String(target));
  const commit = () => {
    const n = Number(draft.replace(/\D/g, ""));
    if (n > 0) onTarget(n);
    else setDraft(String(target));
  };
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-green-500/20 bg-black p-4">
        <div>
          <p className="text-xs font-bold tracking-widest text-gray-400">TODAY&apos;S SESSION</p>
          <p className="mt-1 text-3xl font-black text-yellow-400">
            {plan.todayBaits} baits <span className="text-lg text-gray-400">· {plan.todayPacks} packs · {plan.today.length} colour{plan.today.length === 1 ? "" : "s"}</span>
          </p>
          <p className="text-xs font-bold text-gray-500">
            ≈ {hoursFor(plan.todayBaits)} at ~{BAITS_PER_HOUR} baits/hour (stickbaits; craws and bombs are slower)
          </p>
        </div>
        <label className="text-xs font-bold text-gray-400">
          BAITS I CAN POUR TODAY
          <input
            inputMode="numeric"
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 4))}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && commit()}
            className="mt-1 block w-32 rounded-xl border border-green-500/40 bg-black px-3 py-2 text-xl font-black text-white"
          />
        </label>
      </div>

      <div className="mb-5 rounded-2xl border border-orange-500/30 bg-black p-4">
        <p className="text-xs font-bold tracking-widest text-orange-300">DO FIRST</p>
        <p className="mb-3 text-xs text-gray-500">
          Pinned orders go to the top of the list in full. The rest of the session fills up as normal.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {priority.map((n) => {
            const o = openOrders.find((x) => x.orderNumber === n);
            return (
              <span key={n} className="flex items-center gap-2 rounded-xl bg-orange-500/20 px-3 py-1.5 text-sm font-bold text-orange-200">
                {n}
                {o?.customer ? ` · ${o.customer}` : o ? "" : " (closed)"}
                <button
                  onClick={() => onPriority(priority.filter((x) => x !== n))}
                  className="text-orange-300 hover:text-white"
                  aria-label={`Unpin ${n}`}
                >
                  ✕
                </button>
              </span>
            );
          })}
          <select
            value=""
            onChange={(e) => e.target.value && onPriority([...priority, e.target.value])}
            className="rounded-xl border border-orange-500/40 bg-black px-3 py-1.5 text-sm font-bold text-orange-200"
          >
            <option value="">+ Pin an order…</option>
            {openOrders
              .filter((o) => !priority.includes(o.orderNumber))
              .map((o) => (
                <option key={o.orderNumber} value={o.orderNumber}>
                  {o.orderNumber} · {o.customer || "—"}
                </option>
              ))}
          </select>
        </div>
      </div>

      {plan.today.length === 0 ? (
        <p className="rounded-2xl border border-green-500/30 bg-green-500/5 p-8 text-center font-bold text-green-400">
          ✔ Nothing to pour: orders are covered and the shelf is at PAR.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plan.today.map((g, gi) => (
            <div key={g.colour} className="rounded-2xl border border-green-500/20 bg-black p-4">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h3 className="text-xl font-black text-green-400 md:text-2xl">
                  <span className="mr-2 text-gray-500">{gi + 1}.</span>
                  {g.colour}
                </h3>
                <span className="text-right text-xs font-bold text-gray-400">
                  <span className="text-lg font-black text-yellow-400">{g.baits || "–"}</span> baits · {g.packs} packs
                </span>
              </div>
              <ul className="divide-y divide-white/5">
                {g.lines.map((l) => (
                  <li key={l.key} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{l.name}</p>
                      <p className="truncate text-xs text-gray-500">
                        <span className={`mr-2 rounded px-1.5 py-0.5 font-bold ${REASON[l.reason].cls}`}>{REASON[l.reason].text}</span>
                        {l.reason === "order" || l.reason === "priority"
                          ? (l.orders || []).join(", ")
                          : `shelf ${l.shelf} · par ${l.par}`}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-lg font-black text-yellow-400">{l.packs} packs</p>
                      <p className="text-xs font-bold text-gray-400">{l.baits ? `${l.baits} baits` : "pack size?"}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <a
          href="/admin/production"
          className="rounded-xl bg-green-500 px-4 py-2 text-sm font-black text-black hover:bg-green-400"
        >
          LOG A POUR →
        </a>
        <p className="text-xs text-gray-500">Logged pours show as curing and drop off this list automatically.</p>
      </div>

      {plan.later.length > 0 && (
        <div className="mt-6">
          <button onClick={onToggleLater} className="text-xs font-bold text-gray-400">
            {showLater ? "▾" : "▸"} Next up: {plan.laterPacks} packs · {plan.laterBaits} baits that didn&apos;t fit today
          </button>
          {showLater && (
            <ul className="mt-3 grid gap-2 md:grid-cols-2">
              {plan.later.map((l) => (
                <li key={l.key} className="flex justify-between gap-3 rounded-xl border border-white/5 px-4 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-bold">{l.colour}</span> <span className="text-gray-500">{l.name}</span>
                  </span>
                  <span className="shrink-0 text-gray-400">
                    {l.packs} packs <span className={`ml-1 rounded px-1.5 py-0.5 text-xs font-bold ${REASON[l.reason].cls}`}>{REASON[l.reason].text}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// Tracked labels are "Product – Colour"; custom and untracked lines get their own groups
function colourOf(r: Row) {
  if (r.custom) return "Custom colours";
  if (!r.tracked) return "Not tracked";
  const parts = r.label.split(" – ");
  return parts.length > 1 ? parts[parts.length - 1].trim() : r.label;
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
