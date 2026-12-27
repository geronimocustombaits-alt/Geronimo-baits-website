// Daily pour plan: what to pour in today's session, capped at a bait target.
// Priority: 0) orders pinned as "do first" (always in full),
// 1) packs short for open orders, 2) out-of-stock items with a PAR,
// 3) the rest of what's below PAR (emptiest shelf first). Colours already in
// today's mix are preferred so one plastisol mix does more work.
// Curing packs from open Production batches are already counted.

export const DEFAULT_TARGET_BAITS = 180; // ~2 h session (stickbaits, Dec 2026)
export const BAITS_PER_HOUR = 90;
export const TARGET_KEY = "gb_pour_target";
export const PRIORITY_KEY = "gb_pour_priority";

export type OrderLine = { sku: string; label: string; qty: number };
export type OpenOrder = { orderNumber: string; customer: string; date?: string; lines?: OrderLine[] };

export type MakeRow = {
  sku: string;
  label: string;
  product: string;
  tracked: boolean;
  custom: boolean;
  needed: number;
  left: number;
  short: number;
  baitsPerPack: number;
  orders: string[];
};
export type StockItem = { sku: string; colour: string; product: string; par: number; left: number };
export type Batch = { sku: string; baits: number; status: string; packs: number };

export type PlanLine = {
  key: string;
  sku: string;
  name: string;
  colour: string;
  packs: number;
  perPack: number;
  baits: number;
  reason: "priority" | "order" | "out" | "par";
  orders?: string[];
  shelf?: number;
  par?: number;
};
export type ColourGroup = { colour: string; packs: number; baits: number; lines: PlanLine[] };
export type PourPlan = {
  today: ColourGroup[];
  todayBaits: number;
  todayPacks: number;
  later: PlanLine[];
  laterBaits: number;
  laterPacks: number;
};

export const packSizeOf = (sku: string) => Number((String(sku).match(/-(\d+)$/) || [])[1]) || 0;

// Packs poured in one go: stickbaits (Apache Sticks AP-, Coreshots CS-) come out
// 3 packs at a time, everything else 2.
export const pourStepOf = (sku: string) => (/^(AP|CS)-/i.test(String(sku).trim()) ? 3 : 2);
export const roundUpToPour = (sku: string, packs: number) => {
  const step = pourStepOf(sku);
  return packs > 0 ? Math.ceil(packs / step) * step : 0;
};

export function curingFromBatches(batches: Batch[]) {
  const out: Record<string, number> = {};
  batches.forEach((b) => {
    if (b.status === "Packed") return;
    const per = packSizeOf(b.sku);
    if (!per) return;
    const packs = Math.max(Math.floor(b.baits / per) - (b.packs || 0), 0);
    const key = String(b.sku).toUpperCase();
    out[key] = (out[key] || 0) + packs;
  });
  return out;
}

function colourOfRow(r: MakeRow) {
  if (r.custom) return "Custom colours";
  if (!r.tracked) return "Not tracked";
  const parts = r.label.split(" – ");
  return parts.length > 1 ? parts[parts.length - 1].trim() : r.label;
}

export function buildPourPlan({
  rows,
  stock,
  curingBySku,
  targetBaits,
  notSelling = [],
  priority = [],
}: {
  rows: MakeRow[];
  stock: StockItem[];
  curingBySku: Record<string, number>;
  targetBaits: number;
  notSelling?: string[];
  priority?: OpenOrder[];
}): PourPlan {
  // 0) Pinned orders get the shelf and curing packs first; the rest is poured
  const shelfLeft: Record<string, number> = {};
  const trackedSkus = new Set<string>();
  rows.forEach((r) => {
    const key = (r.sku || "").toUpperCase();
    if (!key || !r.tracked || r.custom) return;
    trackedSkus.add(key);
    shelfLeft[key] = Math.max(r.left, 0);
  });
  const curingLeft = { ...curingBySku };
  const priorityMake: Record<string, number> = {};
  const priorityLines: PlanLine[] = [];
  priority.forEach((o) =>
    (o.lines || []).forEach((l, i) => {
      const key = (l.sku || "").toUpperCase();
      let rest = l.qty;
      if (trackedSkus.has(key)) {
        const a = Math.min(rest, shelfLeft[key] || 0);
        shelfLeft[key] -= a;
        rest -= a;
        const b = Math.min(rest, curingLeft[key] || 0);
        curingLeft[key] = (curingLeft[key] || 0) - b;
        rest -= b;
      }
      if (rest <= 0) return;
      if (key) priorityMake[key] = (priorityMake[key] || 0) + rest;
      const perPack = packSizeOf(l.sku);
      const parts = l.label.split(" – ");
      const custom = /-CC-/i.test(key);
      const stockColour = stock.find((s) => s.sku.toUpperCase() === key)?.colour;
      priorityLines.push({
        key: `x-${o.orderNumber}-${key || i}`,
        sku: l.sku,
        name: parts[0]?.trim() || l.label,
        colour: custom ? "Custom colours" : stockColour || (parts.length > 1 ? parts[parts.length - 1].trim() : "Other"),
        packs: rest,
        perPack,
        baits: rest * perPack,
        reason: "priority",
        orders: [`${o.orderNumber}${o.customer ? ` · ${o.customer}` : ""}`],
      });
    })
  );

  // 1) Order shortages, after shelf and curing
  const orderMake: Record<string, number> = {};
  const neededBySku: Record<string, number> = {};
  const orderLines: PlanLine[] = [];
  rows.forEach((r, i) => {
    const key = (r.sku || "").toUpperCase();
    if (key) neededBySku[key] = (neededBySku[key] || 0) + r.needed;
    const curing = key ? curingBySku[key] || 0 : 0;
    const fullMake = Math.max(r.short - curing, 0);
    if (key) orderMake[key] = (orderMake[key] || 0) + fullMake;
    const make = Math.max(fullMake - (key ? priorityMake[key] || 0 : 0), 0);
    if (!make) return;
    const perPack = r.baitsPerPack || packSizeOf(r.sku);
    orderLines.push({
      key: `o-${key || i}`,
      sku: r.sku,
      name: r.tracked ? r.product : r.label,
      colour: colourOfRow(r),
      packs: make,
      perPack,
      baits: make * perPack,
      reason: "order",
      orders: r.orders,
    });
  });

  // 2) + 3) Back to PAR, on top of what the orders take
  const parLines: (PlanLine & { fill: number })[] = [];
  stock
    .filter((i) => i.par > 0 && !/-CC-/i.test(i.sku) && !notSelling.includes(i.product || "Other"))
    .forEach((i) => {
      const key = i.sku.toUpperCase();
      const shelf = Math.max(i.left, 0);
      const total = Math.max(i.par + (neededBySku[key] || 0) - shelf - (curingBySku[key] || 0), 0);
      const extra = total - (orderMake[key] || 0);
      if (extra <= 0) return;
      const perPack = packSizeOf(i.sku);
      parLines.push({
        key: `p-${key}`,
        sku: i.sku,
        name: String(i.product || i.sku).replace(/\s+"/g, '"').trim(),
        colour: i.colour || "Other",
        packs: extra,
        perPack,
        baits: extra * perPack,
        reason: shelf <= 0 ? "out" : "par",
        shelf,
        par: i.par,
        fill: shelf / i.par,
      });
    });

  const orderColours = new Set([...priorityLines, ...orderLines].map((l) => l.colour));
  parLines.sort(
    (a, b) =>
      Number(b.reason === "out") - Number(a.reason === "out") ||
      Number(orderColours.has(b.colour)) - Number(orderColours.has(a.colour)) ||
      a.fill - b.fill ||
      b.packs - a.packs
  );

  // Fill the session in whole packs
  let room = Math.max(targetBaits, 0);
  const today: PlanLine[] = [];
  const later: PlanLine[] = [];
  priorityLines.forEach((l) => {
    today.push(l);
    room -= l.baits;
  });
  room = Math.max(room, 0);
  const take = (l: PlanLine) => {
    if (!l.perPack) {
      // Unknown pack size (custom / no SKU): orders always go on today's list
      if (l.reason === "order") today.push(l);
      else later.push(l);
      return;
    }
    const fit = Math.min(l.packs, Math.floor(room / l.perPack));
    if (fit > 0) {
      today.push({ ...l, packs: fit, baits: fit * l.perPack });
      room -= fit * l.perPack;
    }
    if (fit < l.packs) later.push({ ...l, packs: l.packs - fit, baits: (l.packs - fit) * l.perPack });
  };
  orderLines.forEach(take);
  parLines.forEach((l) => take({ ...l, fill: undefined } as PlanLine));

  const groups = new Map<string, ColourGroup>();
  today.forEach((l) => {
    const g = groups.get(l.colour) || { colour: l.colour, packs: 0, baits: 0, lines: [] };
    g.packs += l.packs;
    g.baits += l.baits;
    g.lines.push(l);
    groups.set(l.colour, g);
  });
  const sum = (ls: PlanLine[], k: "baits" | "packs") => ls.reduce((t, l) => t + l[k], 0);
  return {
    today: [...groups.values()].sort(
      (a, b) =>
        Number(b.lines.some((l) => l.reason === "priority")) - Number(a.lines.some((l) => l.reason === "priority")) ||
        b.baits - a.baits ||
        a.colour.localeCompare(b.colour)
    ),
    todayBaits: sum(today, "baits"),
    todayPacks: sum(today, "packs"),
    later,
    laterBaits: sum(later, "baits"),
    laterPacks: sum(later, "packs"),
  };
}

export function readPriority(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(PRIORITY_KEY) || "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
export function savePriority(list: string[]) {
  try {
    localStorage.setItem(PRIORITY_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}

export function readTarget() {
  try {
    const n = Number(localStorage.getItem(TARGET_KEY));
    return n > 0 ? n : DEFAULT_TARGET_BAITS;
  } catch {
    return DEFAULT_TARGET_BAITS;
  }
}

export function hoursFor(baits: number) {
  const mins = Math.round((baits / BAITS_PER_HOUR) * 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}
