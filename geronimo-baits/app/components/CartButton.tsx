"use client";

// Cart button (top right) with a slide-out cart panel.
//   <CartButton />          sits inside the homepage and gallery navbars
//   <FloatingCartButton />  floats top right on the other public pages (layout.tsx)

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { formatRand } from "@/lib/shop";
import { onCartChange, parseCart, readRawCart, saveCartLines, type CartLine } from "@/lib/cart";
import { Icon } from "./Icons";

// Pages with their own ordering flow, or where a cart makes no sense.
// The homepage and gallery are left out because their navbars have the button.
const HIDDEN_ON = ["/gallery", "/admin", "/dealer", "/order", "/payment-success", "/payment-cancelled"];

export function FloatingCartButton() {
  const pathname = usePathname() || "/";
  if (pathname === "/") return null;
  if (HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return (
    <div className="fixed right-6 top-6 z-50">
      <CartButton />
    </div>
  );
}

export default function CartButton() {
  const raw = useSyncExternalStore(onCartChange, readRawCart, () => "");
  const { cart, huntBoxName, huntBoxSize } = useMemo(() => parseCart(raw), [raw]);
  const [open, setOpen] = useState(false);
  const count = cart.reduce((total, item) => total + item.qty, 0);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-track="open_cart"
        aria-haspopup="dialog"
        aria-label={`Open cart, ${count} ${count === 1 ? "pack" : "packs"}`}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-green-500 bg-black/80 text-green-500 backdrop-blur-md transition hover:bg-green-500 hover:text-black"
      >
        <Icon name="basket" className="h-6 w-6" />
        {count > 0 && (
          <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-black bg-green-500 px-1 text-xs font-black text-black">
            {count}
          </span>
        )}
      </button>

      {open &&
        // Drawn on <body>, because the navbar's blur would trap a fixed panel.
        createPortal(
          <CartPanel
            cart={cart}
            count={count}
            huntBoxName={huntBoxName}
            huntBoxSize={huntBoxSize}
            onClose={() => setOpen(false)}
          />,
          document.body
        )}
    </>
  );
}

function CartPanel({
  cart,
  count,
  huntBoxName,
  huntBoxSize,
  onClose,
}: {
  cart: CartLine[];
  count: number;
  huntBoxName: string;
  huntBoxSize: number;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const panelRef = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState("");

  const total = cart.reduce((sum, item) => sum + Number(item.price) * item.qty, 0);
  const packsLeft = huntBoxName ? huntBoxSize - count : 0;
  const boxFull = Boolean(huntBoxName) && packsLeft <= 0;

  // Lock the page behind the panel, close on Escape, keep Tab inside,
  // and hand focus back to the cart button afterwards.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)");
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panelRef.current)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus({ preventScroll: true });
    };
    // Runs once per opening; onClose only flips the open state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Check live prices and stock each time the panel opens.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const live = await (await fetch("/api/products")).json();
        if (cancelled || !Array.isArray(live) || live.length === 0) return;
        const current = parseCart(readRawCart()).cart;
        let changed = false;
        const next = current.flatMap((item) => {
          const product = live.find((p: CartLine) => p.sku === item.sku);
          const qty = Math.min(item.qty, Number(product?.stockQty) || 0);
          if (qty !== item.qty || Number(product?.price) !== Number(item.price)) changed = true;
          return product && qty > 0 ? [{ ...product, qty }] : [];
        });
        if (JSON.stringify(next) !== JSON.stringify(current)) saveCartLines(next);
        if (changed) setNotice("Stock or prices changed, so we updated your cart.");
      } catch {
        // Offline: the order is checked again on the server before payment.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setQty = (sku: string, qty: number) => {
    saveCartLines(
      cart.flatMap((item) => (item.sku !== sku ? [item] : qty > 0 ? [{ ...item, qty }] : []))
    );
  };

  const goToCheckout = () => {
    onClose();
    // Already on the shop page: wait for the panel to close, then scroll.
    if (pathname === "/baits") {
      setTimeout(
        () => document.getElementById("cart")?.scrollIntoView({ behavior: "smooth", block: "start" }),
        50
      );
    }
  };

  return (
    <div className="fixed inset-0 z-[110]">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        tabIndex={-1}
        className="cart-panel absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-green-500/40 bg-black text-white outline-none"
      >
        <div className="flex items-center justify-between border-b border-green-500/20 px-6 py-5">
          <h2 className="text-2xl uppercase tracking-wider">
            {huntBoxName || "Your cart"}{" "}
            <span className="text-green-500">
              ({huntBoxName ? `${count}/${huntBoxSize}` : count})
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 text-2xl leading-none text-gray-300 transition hover:border-green-500 hover:text-green-500"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5">
          {notice && (
            <p role="status" className="mb-4 rounded-xl border border-orange-400/40 bg-orange-400/10 px-4 py-3 text-sm font-bold text-orange-300">
              {notice}
            </p>
          )}

          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <Icon name="basket" className="mx-auto h-14 w-14 text-green-500/50" />
              <p className="mt-5 text-lg text-gray-300">Your cart is empty.</p>
              <Link
                href="/baits"
                onClick={onClose}
                className="mt-6 inline-block rounded-xl bg-green-500 px-6 py-3 font-bold text-black transition hover:bg-green-400"
              >
                SHOP THE RANGE
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {cart.map((item) => {
                const atLimit = item.qty >= (Number(item.stockQty) || 0);
                return (
                  <li key={item.sku} className="rounded-2xl border border-green-500/20 bg-zinc-950 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold">{item.colour}</p>
                        {item.colourAlt && <p className="text-xs text-gray-400">({item.colourAlt})</p>}
                        <p className="text-sm text-gray-400">{item.bait}</p>
                      </div>
                      <p className="font-bold text-green-500">{formatRand(Number(item.price) * item.qty)}</p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center rounded-xl border border-green-500/40">
                        <button
                          type="button"
                          onClick={() => setQty(item.sku, item.qty - 1)}
                          aria-label={`One less ${item.bait} ${item.colour}`}
                          className="h-11 w-11 text-xl font-bold text-green-500"
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-bold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => setQty(item.sku, item.qty + 1)}
                          disabled={atLimit || boxFull}
                          aria-label={`One more ${item.bait} ${item.colour}`}
                          className="h-11 w-11 text-xl font-bold text-green-500 disabled:text-zinc-600"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQty(item.sku, 0)}
                        className="h-11 px-2 text-sm font-bold text-red-400 hover:text-red-300"
                      >
                        REMOVE
                      </button>
                    </div>
                    {atLimit && <p className="mt-2 text-xs text-orange-300">That&apos;s all we have in stock.</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-green-500/20 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            {packsLeft > 0 && (
              <p className="mb-3 text-center text-sm font-bold text-green-400">
                Add {packsLeft} more {packsLeft === 1 ? "pack" : "packs"} to fill your {huntBoxName}.
              </p>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-gray-300">Products</span>
              <span className="text-2xl font-black text-green-500">{formatRand(total)}</span>
            </div>
            <p className="mt-1 text-sm text-gray-400">Delivery is added at checkout.</p>
            {packsLeft > 0 ? (
              <Link
                href="/baits"
                onClick={onClose}
                className="mt-4 block rounded-2xl bg-green-500 px-6 py-4 text-center text-lg font-black text-black transition hover:bg-green-400"
              >
                KEEP FILLING YOUR BOX
              </Link>
            ) : (
              <Link
                href="/baits#cart"
                onClick={goToCheckout}
                className="mt-4 block rounded-2xl bg-green-500 px-6 py-4 text-center text-lg font-black text-black transition hover:bg-green-400"
              >
                CHECKOUT →
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
