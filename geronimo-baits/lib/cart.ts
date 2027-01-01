// The saved cart, shared by the shop page and the cart button (top right).
// The shop page owns the full checkout; the cart panel only reads the cart and
// changes quantities. Both tell each other about changes with CART_EVENT.

import { SAVED_CART_KEY } from "@/lib/shop";

export type CartLine = {
  sku: string;
  bait: string;
  colour: string;
  size: string;
  price: string;
  stockQty: string;
  colourAlt?: string;
  qty: number;
};

export type SavedCart = {
  cart: CartLine[];
  huntBoxName: string;
  huntBoxSize: number;
};

const CART_EVENT = "gb-cart-changed";

// The raw saved text ("" when empty or storage is unavailable).
export function readRawCart(): string {
  try {
    return localStorage.getItem(SAVED_CART_KEY) || "";
  } catch {
    return "";
  }
}

export function parseCart(raw: string): SavedCart {
  try {
    const saved = JSON.parse(raw || "null");
    return {
      cart: Array.isArray(saved?.cart) ? saved.cart : [],
      huntBoxName: saved?.huntBoxName || "",
      huntBoxSize: Number(saved?.huntBoxSize) || 0,
    };
  } catch {
    return { cart: [], huntBoxName: "", huntBoxSize: 0 };
  }
}

// Call after saving the cart. from = who changed it ("panel" or "page").
export function announceCart(from: "panel" | "page") {
  window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: from }));
}

// Changes only the items; name, address, Hunt Box etc. stay as saved.
export function saveCartLines(cart: CartLine[]) {
  try {
    const saved = JSON.parse(readRawCart() || "null") || {};
    localStorage.setItem(SAVED_CART_KEY, JSON.stringify({ ...saved, cart }));
  } catch {
    return;
  }
  announceCart("panel");
}

// Any change, including one made in another tab.
export function onCartChange(callback: () => void) {
  window.addEventListener(CART_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CART_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

// Only changes made in the cart panel (used by the shop page).
export function onPanelChange(callback: (cart: CartLine[]) => void) {
  const listener = (e: Event) => {
    if ((e as CustomEvent).detail === "panel") callback(parseCart(readRawCart()).cart);
  };
  window.addEventListener(CART_EVENT, listener);
  return () => window.removeEventListener(CART_EVENT, listener);
}
