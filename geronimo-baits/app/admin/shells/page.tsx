"use client";

import { useEffect, useMemo, useState } from "react";
import AdminNav from "../AdminNav";
import MakeStats from "../MakeStats";
import { sheetAction } from "@/lib/sheetAction";

// Coreshot shells: shoot the outsides, they cure 24 h, then shoot the cores.
// "Shoot cores" logs a normal Production batch for those baits (which then
// cures and packs like any other) and counts them off the shell batch.

type Shell = {
  shell: string;
  dateShot: string;
  sku: string;
  colour: string;
  shells: number;
  plastisolMl: number;
  status: string;
  cored: number;
  dateCored: string;
  notes: string;
};
type InvItem = { sku: string; product: string; colour: string };
type Batch = { sku: string; baits: number; status: string; packs: number };

const digits = (v: string) => v.replace(/\D/g, "").slice(0, 6);

// Shells cure 24 hours before the cores go in
const CURE_HOURS = 24;
// Shell IDs carry the shot time in South African time, e.g. S261214-1641-BB = 14 Dec 2026 16:41
function shotAt(s: { shell: string; dateShot: string }) {
  const m = s.shell.match(/^S(\d{2})(\d{2})(\d{2})-(\d{2})(\d{2})/);
  if (m) return Date.UTC(2000 + +m[1], +m[2] - 1, +m[3], +m[4] - 2, +m[5]); // SAST = UTC+2
  const d = Date.parse(`${s.dateShot}T00:00:00+02:00`);
  return Number.isNaN(d) ? 0 : d;
}
function timeLeft(ms: number) {
  const mins = Math.ceil(ms / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}
// Core colour shot into each coreshot colour (by the coreshot's colour name)
const CORE_OF: Record<string, string> = {
  blackandblue: "Black",
  foolsgold: "Black",
  grapecrush: "Black",
  blackcherry: "Black",
  watermelonred: "Red",
  cottoncrush: "Pink",
  whitewalker: "White",
  chartreuse: "Chartreuse",
};
const CORE_ORDER = ["Black", "Red", "Pink", "White", "Chartreuse"];
const coreOf = (colour: string) => CORE_OF[colour.toLowerCase().replace(/[^a-z]/g, "")] || "Other";

const perPack = (sku: string) => Number((sku.match(/-(\d+)$/) || [])[1]) || 0;

export default function ShellsPage() {
  const [shells, setShells] = useState<Shell[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [inventory, setInventory] = useState<InvItem[]>([]);

  const [product, setProduct] = useState("");
  const [sku, setSku] = useState("");
  const [count, setCount] = useState("");
  const [ml, setMl] = useState("");
  const [notes, setNotes] = useState("");

  // Per shell batch: how many to core, which colour, and core plastisol ml
  const [coreCounts, setCoreCounts] = useState<Record<string, string>>({});
  const [coreSkus, setCoreSkus] = useState<Record<string, string>>({});
  const [coreMl, setCoreMl] = useState<Record<string, string>>({});

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  async function load() {
    const [data, prod] = await Promise.all([
      sheetAction<{ shells: Shell[] }>("getShells"),
      sheetAction<{ batches: Batch[] }>("getBatches"),
    ]);
    if (prod.success) setBatches(prod.batches || []);
    if (!data.success) setMessage({ type: "error", text: data.error || "Couldn't load shells" });
    else setShells(data.shells || []);
    setLoading(false);
  }

  async function loadInventory() {
    try {
      const response = await fetch("/api/admin/inventory", { cache: "no-store" });
      const data = await response.json();
      if (data.success && Array.isArray(data.items)) setInventory(data.items);
    } catch {
      // the list still works; the dropdowns just stay empty
    }
  }

  useEffect(() => {
    load();
    loadInventory();
  }, []);

  // Only coreshot baits in the dropdown (falls back to every bait if none match)
  const coreItems = useMemo(() => {
    const cs = inventory.filter((i) => /core/i.test(i.product) || /^CS-/i.test(i.sku));
    return cs.length ? cs : inventory;
  }, [inventory]);
  const products = useMemo(() => [...new Set(coreItems.map((i) => i.product).filter(Boolean))], [coreItems]);
  const colours = useMemo(() => coreItems.filter((i) => i.product === product), [coreItems, product]);
  const itemBySku = useMemo(() => {
    const m: Record<string, InvItem> = {};
    inventory.forEach((i) => (m[i.sku.toUpperCase()] = i));
    return m;
  }, [inventory]);
  const productOf = (s: string) => itemBySku[String(s).toUpperCase()]?.product || "";

  async function addShell(e: React.FormEvent) {
    e.preventDefault();
    setBusy("add");
    setMessage(null);
    const data = await sheetAction<{ shell: string; known: boolean }>("addShell", {
      sku: sku.trim().toUpperCase(),
      shells: Number(count) || 0,
      plastisolMl: Number(ml) || 0,
      notes,
    });
    setBusy("");
    if (!data.success) {
      setMessage({ type: "error", text: data.error || "Couldn't save the shells" });
      return;
    }
    setMessage({
      type: data.known ? "ok" : "error",
      text: data.known
        ? `Shells ${data.shell} logged — curing for ${CURE_HOURS} h.`
        : `Shells ${data.shell} logged, but ${sku.toUpperCase()} isn't on the Inventory tab.`,
    });
    setProduct("");
    setSku("");
    setCount("");
    setMl("");
    setNotes("");
    load();
  }

  async function shootCores(s: Shell, ready: boolean) {
    const left = Math.max(s.shells - s.cored, 0);
    const baits = Number(coreCounts[s.shell] || left) || 0;
    const coreSku = coreSkus[s.shell] || s.sku;
    if (!(baits > 0)) {
      setMessage({ type: "error", text: "Enter how many shells you cored." });
      return;
    }
    if (baits > left) {
      setMessage({ type: "error", text: `Only ${left} shells left in this batch.` });
      return;
    }
    const colour = itemBySku[coreSku.toUpperCase()]?.colour || coreSku;
    const question =
      (ready ? "" : `These shells haven't had ${CURE_HOURS} h yet. `) +
      `Core ${baits} shell(s) as ${colour}? They move to Production and start their ${CURE_HOURS} h cure.`;
    if (!window.confirm(question)) return;
    setBusy(s.shell);
    const data = await sheetAction<{ batch: string; left: number }>("coreShell", {
      shell: s.shell,
      sku: coreSku,
      baits,
      plastisolMl: Number(coreMl[s.shell]) || 0,
    });
    setBusy("");
    if (!data.success) {
      setMessage({ type: "error", text: data.error || "Couldn't log the cores" });
      return;
    }
    setMessage({
      type: "ok",
      text: `Cores in — Production batch ${data.batch} is curing.${data.left ? ` ${data.left} shells still waiting.` : ""}`,
    });
    setCoreCounts((c) => ({ ...c, [s.shell]: "" }));
    setCoreMl((c) => ({ ...c, [s.shell]: "" }));
    load();
  }

  async function removeShell(s: Shell) {
    if (!window.confirm(`Remove shell batch ${s.shell} (${s.colour || s.sku}, ${s.shells} shells)?`)) return;
    setBusy(s.shell);
    const data = await sheetAction("deleteShell", { shell: s.shell });
    setBusy("");
    if (!data.success) {
      setMessage({ type: "error", text: data.error || "Couldn't remove the shells" });
      return;
    }
    setMessage({ type: "ok", text: `Shell batch ${s.shell} removed.` });
    load();
  }

  const active = shells.filter((s) => s.status !== "Cored");
  const done = shells.filter((s) => s.status === "Cored");
  const waiting = active.reduce((t, s) => t + Math.max(s.shells - s.cored, 0), 0);
  // Packs the waiting shells will make once cored (per shell batch, whole packs)
  const packsToCome = active.reduce((t, s) => {
    const per = perPack(s.sku);
    return t + (per ? Math.floor(Math.max(s.shells - s.cored, 0) / per) : 0);
  }, 0);
  const readyCount = active
    .filter((s) => !shotAt(s) || now >= shotAt(s) + CURE_HOURS * 3600000)
    .reduce((t, s) => t + Math.max(s.shells - s.cored, 0), 0);

  // Packs to come, per SKU: open Production batches (curing / packing)
  const curingBySku = useMemo(() => {
    const m: Record<string, number> = {};
    batches.forEach((b) => {
      if (b.status === "Packed") return;
      const per = perPack(b.sku);
      if (!per) return;
      const packs = Math.max(Math.floor(b.baits / per) - (b.packs || 0), 0);
      if (packs) m[b.sku.toUpperCase()] = (m[b.sku.toUpperCase()] || 0) + packs;
    });
    return m;
  }, [batches]);
  const isCoreshot = (sku: string) => /^CS-/i.test(sku) || /core/i.test(productOf(sku));
  // Coreshots: shells waiting (as packs) + cored batches curing in Production, per colour
  const coreshotsToCome = useMemo(() => {
    const m: Record<string, { sku: string; shells: number; curing: number }> = {};
    const row = (sku: string) => (m[sku.toUpperCase()] ||= { sku: sku.toUpperCase(), shells: 0, curing: 0 });
    // Every coreshot colour on the Inventory tab, in sheet order, even with nothing on the way
    inventory.filter((i) => isCoreshot(i.sku)).forEach((i) => row(i.sku));
    active.forEach((s) => {
      const per = perPack(s.sku);
      const packs = per ? Math.floor(Math.max(s.shells - s.cored, 0) / per) : 0;
      if (packs) row(s.sku).shells += packs;
    });
    Object.entries(curingBySku).forEach(([sku, n]) => {
      if (isCoreshot(sku)) row(sku).curing += n;
    });
    return Object.values(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, curingBySku, itemBySku, inventory]);

  // Cores to shoot, grouped by core colour: shells waiting (and how many have had 24 h)
  const coresToShoot = (() => {
    const m: Record<string, { core: string; shells: number; ready: number; from: Record<string, number> }> = {};
    CORE_ORDER.forEach((c) => (m[c] = { core: c, shells: 0, ready: 0, from: {} }));
    active.forEach((s) => {
      const left = Math.max(s.shells - s.cored, 0);
      if (!left) return;
      const colour = s.colour || itemBySku[s.sku.toUpperCase()]?.colour || s.sku;
      const core = coreOf(colour);
      const g = (m[core] ||= { core, shells: 0, ready: 0, from: {} });
      g.shells += left;
      if (!shotAt(s) || now >= shotAt(s) + CURE_HOURS * 3600000) g.ready += left;
      g.from[colour] = (g.from[colour] || 0) + left;
    });
    return Object.values(m);
  })();

  const field = "rounded-xl border border-green-500/30 bg-black px-4 py-3 text-sm outline-none focus:border-green-500";

  return (
    <main className="admin-bg min-h-screen px-4 py-10 text-white md:px-6">
      <section className="mx-auto max-w-7xl">
        <AdminNav
          current="/admin/shells"
          title="CORESHOT SHELLS"
          subtitle="Coreshots: shoot the outsides → cure 24 h → shoot the cores. Cored shells move to Production."
        />

        <MakeStats />

        <form onSubmit={addShell} className="rounded-3xl border border-green-500/20 bg-black/70 p-4 md:p-6">
          <h2 className="mb-4 text-xl font-black">LOG SHELLS</h2>
          <div className="grid gap-3 md:grid-cols-5">
            <div className="grid grid-cols-2 gap-3 md:col-span-2">
              <select
                value={product}
                onChange={(e) => {
                  setProduct(e.target.value);
                  setSku("");
                }}
                required
                className={field}
              >
                <option value="">{inventory.length ? "Bait…" : "Loading baits…"}</option>
                {products.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select value={sku} onChange={(e) => setSku(e.target.value)} required disabled={!product} className={`${field} disabled:opacity-50`}>
                <option value="">Colour…</option>
                {colours.map((i) => (
                  <option key={i.sku} value={i.sku}>
                    {i.colour || i.sku}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={count}
              onChange={(e) => setCount(digits(e.target.value))}
              type="text"
              inputMode="numeric"
              placeholder="Shells shot"
              required
              className={field}
            />
            <input
              value={ml}
              onChange={(e) => setMl(digits(e.target.value))}
              type="text"
              inputMode="numeric"
              placeholder="Plastisol ml (optional)"
              className={field}
            />
            <button
              disabled={busy === "add"}
              className="rounded-xl bg-green-500 px-4 py-3 text-sm font-black text-black hover:bg-green-400 disabled:opacity-50"
            >
              {busy === "add" ? "SAVING..." : "＋ ADD SHELLS"}
            </button>
          </div>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (mould, outside colour mix, etc.)"
            className="mt-3 w-full rounded-xl border border-green-500/20 bg-black px-4 py-2 text-sm outline-none focus:border-green-500"
          />
          <p className="mt-2 text-xs text-gray-500">
            Pick the coreshot colour the shells are for. When they&apos;ve had {CURE_HOURS} h, hit Shoot cores — that logs a
            Production batch, which starts its own {CURE_HOURS} h cure before packing.
          </p>
        </form>

        {message && (
          <p
            className={`mt-4 rounded-xl px-4 py-3 text-sm font-bold ${
              message.type === "ok" ? "border border-green-500/40 bg-green-500/10 text-green-400" : "border border-red-500/40 bg-red-500/10 text-red-400"
            }`}
          >
            {message.text}
          </p>
        )}

        <div className="mt-8 rounded-3xl border border-green-500/20 bg-black/70 p-4 md:p-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-xl font-black">WAITING FOR CORES ({active.length})</h2>
            <div className="flex flex-wrap gap-3">
              <div className="rounded-2xl border border-yellow-500/30 px-4 py-2 text-right">
                <p className="text-[10px] font-bold text-gray-400">SHELLS WAITING</p>
                <p className="text-2xl font-black text-yellow-400">{waiting}</p>
              </div>
              <div className="rounded-2xl border border-sky-500/30 px-4 py-2 text-right">
                <p className="text-[10px] font-bold text-gray-400">PACKS TO COME</p>
                <p className="text-2xl font-black text-sky-400">{packsToCome}</p>
              </div>
              <div className="rounded-2xl border border-green-500/30 px-4 py-2 text-right">
                <p className="text-[10px] font-bold text-gray-400">READY TO CORE</p>
                <p className="text-2xl font-black text-green-400">{readyCount}</p>
              </div>
            </div>
          </div>
          {loading ? (
            <p className="p-6 text-center text-gray-400">Loading shells...</p>
          ) : active.length === 0 ? (
            <p className="p-6 text-center text-gray-500">No shells waiting. Log some above.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {active.map((s) => {
                const left = Math.max(s.shells - s.cored, 0);
                const per = perPack(s.sku);
                const start = shotAt(s);
                const readyAt = start + CURE_HOURS * 3600000;
                const ready = !start || now >= readyAt;
                const cured = start ? Math.min(Math.max((now - start) / (CURE_HOURS * 3600000), 0), 1) : 1;
                const siblings = coreItems.filter((i) => i.product === productOf(s.sku));
                return (
                  <div key={s.shell} className={`rounded-2xl border bg-black p-4 ${ready ? "border-green-500/60" : "border-yellow-500/30"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-lg font-black text-green-400">
                          {productOf(s.sku) || s.sku}
                          {s.colour && <span className="text-white"> · {s.colour}</span>}
                        </p>
                        <p className="text-xs text-gray-500">
                          {s.sku} · {s.shell} · shot {s.dateShot} · {s.shells} shells
                          {s.plastisolMl ? ` · ${s.plastisolMl} ml` : ""}
                        </p>
                        {s.notes && <p className="mt-1 text-xs text-gray-400">{s.notes}</p>}
                        <p className="mt-2 text-sm font-bold">
                          <span className="text-green-400">{s.cored}</span>
                          <span className="text-gray-400"> of {s.shells} cored · </span>
                          <span className="text-yellow-400">{left} shells left</span>
                          {per > 0 && <span className="text-gray-500"> (≈{Math.floor(left / per)} packs)</span>}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-black ${
                          ready ? "bg-green-500 text-black" : "bg-yellow-500/15 text-yellow-400"
                        }`}
                      >
                        {ready ? "✔ READY TO CORE" : "CURING"}
                      </span>
                    </div>
                    {start > 0 && (
                      <div className="mt-3">
                        <div className="mb-1 flex justify-between text-xs font-bold">
                          {ready ? (
                            <span className="text-green-400">Cured — shoot the cores</span>
                          ) : (
                            <span className="text-yellow-400">⏱ Ready in {timeLeft(readyAt - now)}</span>
                          )}
                          <span className="text-gray-500">
                            ready{" "}
                            {new Date(readyAt).toLocaleString("en-ZA", {
                              weekday: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                              timeZone: "Africa/Johannesburg",
                            })}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/5">
                          <div className={`h-full rounded-full ${ready ? "bg-green-500" : "bg-yellow-400"}`} style={{ width: `${Math.round(cured * 100)}%` }} />
                        </div>
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-2 text-xs text-gray-400">
                        Core
                        <input
                          type="text"
                          inputMode="numeric"
                          value={coreCounts[s.shell] || String(left)}
                          onChange={(e) => setCoreCounts((c) => ({ ...c, [s.shell]: digits(e.target.value) }))}
                          className="w-20 rounded-lg border border-green-500/30 bg-black px-2 py-2 text-center font-black text-green-500"
                        />
                      </label>
                      {siblings.length > 1 && (
                        <select
                          value={coreSkus[s.shell] || s.sku}
                          onChange={(e) => setCoreSkus((c) => ({ ...c, [s.shell]: e.target.value }))}
                          className="rounded-lg border border-green-500/30 bg-black px-2 py-2 text-xs"
                          title="Coreshot colour these cores make"
                        >
                          {siblings.map((i) => (
                            <option key={i.sku} value={i.sku}>
                              {i.colour || i.sku}
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Core ml"
                        value={coreMl[s.shell] ?? ""}
                        onChange={(e) => setCoreMl((c) => ({ ...c, [s.shell]: digits(e.target.value) }))}
                        className="w-24 rounded-lg border border-green-500/30 bg-black px-2 py-2 text-center text-xs"
                      />
                      <button
                        disabled={busy === s.shell}
                        onClick={() => shootCores(s, ready)}
                        className={`rounded-xl px-4 py-2 text-xs font-black disabled:opacity-50 ${
                          ready ? "bg-green-500 text-black hover:bg-green-400" : "border border-yellow-500/60 text-yellow-400 hover:bg-yellow-500 hover:text-black"
                        }`}
                      >
                        {busy === s.shell ? "SAVING..." : "🎯 SHOOT CORES"}
                      </button>
                      <button
                        disabled={busy === s.shell}
                        onClick={() => removeShell(s)}
                        className="ml-auto rounded-xl border border-red-500/50 px-4 py-2 text-xs font-black text-red-400 hover:bg-red-500 hover:text-black disabled:opacity-50"
                      >
                        🗑 REMOVE
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-8 rounded-3xl border border-green-500/20 bg-black/70 p-4 md:p-6">
          <h2 className="mb-1 text-xl font-black">PACKS TO COME</h2>
          <p className="mb-4 text-xs text-gray-500">Shells waiting for cores, plus batches curing or being packed on Production.</p>
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-black tracking-wider text-green-400">CORESHOT COLOURS</h3>
              {coreshotsToCome.length === 0 ? (
                <p className="text-sm text-gray-500">Loading coreshot colours…</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[10px] font-bold text-gray-400">
                      <th className="py-1">COLOUR</th>
                      <th className="py-1 text-right">IN SHELLS</th>
                      <th className="py-1 text-right">CURING</th>
                      <th className="py-1 text-right">PACKS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {coreshotsToCome.map((r) => (
                      <tr key={r.sku}>
                        <td className="py-2">
                          <b>{itemBySku[r.sku]?.colour || r.sku}</b>
                          <span className="block text-xs text-gray-500">{productOf(r.sku) || r.sku}</span>
                        </td>
                        <td className="py-2 text-right font-bold text-yellow-400">{r.shells || "–"}</td>
                        <td className="py-2 text-right font-bold text-sky-400">{r.curing || "–"}</td>
                        <td className={`py-2 text-right font-black ${r.shells + r.curing ? "text-green-500" : "text-gray-600"}`}>{r.shells + r.curing}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-black tracking-wider text-green-400">CORES TO SHOOT</h3>
              <ul className="divide-y divide-white/5 text-sm">
                {coresToShoot.map((g) => (
                  <li key={g.core} className="flex items-start justify-between gap-3 py-2">
                    <span>
                      <b>{g.core} core</b>
                      <span className="block text-xs text-gray-500">
                        {Object.keys(g.from).length
                          ? Object.entries(g.from)
                              .map(([c, n]) => `${c} ${n}`)
                              .join(" · ")
                          : "no shells waiting"}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className={`block font-black ${g.shells ? "text-yellow-400" : "text-gray-600"}`}>{g.shells} shells</span>
                      {g.shells > 0 && <span className="block text-xs font-bold text-green-400">{g.ready} ready</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-gray-500">
                Black core → Black and Blue, Fools Gold, Grape Crush, Black Cherry · Red → Watermelon Red · Pink → Cotton Crush ·
                White → White Walker · Chartreuse → Chartreuse
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-3xl border border-green-500/20 bg-black/70 p-4 md:p-6">
          <h2 className="mb-4 text-xl font-black">CORED</h2>
          {done.length === 0 ? (
            <p className="text-sm text-gray-500">Nothing cored yet.</p>
          ) : (
            <ul className="divide-y divide-white/5 text-sm">
              {done.slice(0, 40).map((s) => (
                <li key={s.shell} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <b>{productOf(s.sku) || s.sku}</b> <span className="text-gray-400">{s.colour}</span>
                    <span className="block text-xs text-gray-500">
                      {s.shell} · shot {s.dateShot} · cored {s.dateCored}
                    </span>
                  </span>
                  <span className="font-black text-green-500">{s.cored} shells</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
