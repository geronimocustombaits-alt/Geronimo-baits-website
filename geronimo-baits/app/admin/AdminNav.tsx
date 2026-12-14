"use client";

import { useEffect, useState } from "react";
import { sheetAction } from "@/lib/sheetAction";

// Shared header + menu for every back office screen.
// The menu is grouped (Today · Orders · Make · Stock & Sales · Marketing); the
// pages of the group you're in show underneath. PUBLIC ORDERS and DEALER ORDERS
// show a count of orders still waiting to be packed.

type NavLink = { href: string; label: string; red?: boolean };
const GROUPS: { label: string; links: NavLink[] }[] = [
  { label: "TODAY", links: [{ href: "/admin/today", label: "TODAY" }] },
  {
    label: "ORDERS",
    links: [
      { href: "/admin", label: "PUBLIC ORDERS" },
      { href: "/admin/dealer-orders", label: "DEALER ORDERS", red: true },
    ],
  },
  {
    label: "MAKE",
    links: [
      { href: "/admin/make", label: "MAKE" },
      { href: "/admin/shells", label: "CORESHOT SHELLS" },
      { href: "/admin/production", label: "PRODUCTION" },
      { href: "/admin/labels", label: "🏷 LABELS" },
      { href: "/admin/scan", label: "📷 SCANNER" },
    ],
  },
  {
    label: "STOCK & SALES",
    links: [
      { href: "/admin/stock", label: "STOCK" },
      { href: "/admin/sales", label: "SALES" },
      { href: "/admin/recap", label: "RECAP" },
    ],
  },
  {
    label: "MARKETING",
    links: [
      { href: "/admin/stats", label: "📈 STATS" },
      { href: "/admin/gallery", label: "🖼 GALLERY" },
      { href: "/admin/ambassadors", label: "AMBASSADORS" },
      { href: "/admin/dealers", label: "DEALER LINKS" },
    ],
  },
];

export default function AdminNav({
  current,
  title,
  subtitle,
}: {
  current: string;
  title: string;
  subtitle?: string;
}) {
  const [counts, setCounts] = useState<Record<string, number>>({});

  // Open orders (not packed / shipped / completed / cancelled / void / on hold)
  useEffect(() => {
    Promise.all([
      fetch("/api/admin/orders", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])),
      // Shops on the Retailers tab: their Zoho invoices count as dealer orders
      sheetAction<{ dealers: { name: string }[] }>("getDealers").catch(() => ({ success: false, dealers: [] })),
    ])
      .then(([orders, dealerData]) => {
        const shops = new Set(
          ((dealerData as { dealers?: { name: string }[] }).dealers || []).map((d) => String(d.name || "").trim().toLowerCase())
        );
        if (!Array.isArray(orders)) return;
        const done = ["packed", "shipped", "completed", "cancelled"];
        const open = orders.filter(
          (o: { orderStatus?: string; paymentStatus?: string }) =>
            !done.includes(String(o.orderStatus || "").toLowerCase()) &&
            !String(o.orderStatus || "").toLowerCase().startsWith("on hold") &&
            !String(o.paymentStatus || "").toLowerCase().includes("void")
        );
        const dealer = (o: { paymentMethod?: string; customerName?: string }) =>
          String(o.paymentMethod || "").toLowerCase() === "dealer" ||
          shops.has(String(o.customerName || "").trim().toLowerCase());
        setCounts({
          "/admin": open.filter((o: { paymentMethod?: string; customerName?: string }) => !dealer(o)).length,
          "/admin/dealer-orders": open.filter(dealer).length,
        });
      })
      .catch(() => {});
  }, []);

  async function logout() {
    await fetch("/api/admin/login", { method: "DELETE" });
    window.location.href = "/admin/login";
  }

  return (
    <div className="mb-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <p className="text-sm font-black tracking-[0.4em] text-green-500">GERONIMO BAITS</p>
          <h1 className="mt-3 text-4xl font-black md:text-5xl">{title}</h1>
          {subtitle && <p className="mt-3 text-gray-400">{subtitle}</p>}
        </div>
        <button
          onClick={logout}
          className="self-start rounded-xl border border-red-500/60 px-5 py-2 text-sm font-bold text-red-400 transition hover:bg-red-500 hover:text-black"
        >
          LOG OUT
        </button>
      </div>
      {(() => {
        const activeGroup = GROUPS.find((g) => g.links.some((l) => l.href === current)) || GROUPS[1];
        const groupCount = (g: (typeof GROUPS)[number]) => g.links.reduce((n, l) => n + (counts[l.href] || 0), 0);
        const badge = (count: number, active: boolean) =>
          count > 0 && (
            <span
              className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] leading-none ${
                active ? "bg-black text-white" : "bg-red-500 text-white"
              }`}
              title="Orders waiting to be packed"
            >
              {count}
            </span>
          );
        return (
          <nav className="mt-6 space-y-2">
            <div className="flex flex-wrap gap-2">
              {GROUPS.map((group) => {
                const active = group === activeGroup;
                return (
                  <a
                    key={group.label}
                    href={group.links[0].href}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black tracking-wider transition ${
                      active
                        ? "bg-green-500 text-black"
                        : "border border-green-500 bg-black text-green-500 hover:bg-green-500 hover:text-black"
                    }`}
                  >
                    {group.label}
                    {badge(groupCount(group), active)}
                  </a>
                );
              })}
            </div>
            {activeGroup.links.length > 1 && (
              <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-black/70 p-2">
                {activeGroup.links.map((link) => {
                  const active = current === link.href;
                  const colours = link.red
                    ? active
                      ? "bg-red-500 text-black"
                      : "text-red-400 hover:bg-red-500 hover:text-black"
                    : active
                      ? "bg-white text-black"
                      : "text-gray-300 hover:bg-white/10 hover:text-white";
                  return (
                    <a
                      key={link.href}
                      href={link.href}
                      className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-black tracking-wider transition ${colours}`}
                    >
                      {link.label}
                      {badge(counts[link.href] || 0, active)}
                    </a>
                  );
                })}
              </div>
            )}
          </nav>
        );
      })()}
    </div>
  );
}
