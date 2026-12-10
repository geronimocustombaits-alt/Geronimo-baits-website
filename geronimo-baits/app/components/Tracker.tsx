"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Anonymous site stats: page views, where visitors came from and which
// buttons they press. No cookies; nothing personal is sent.
//
// Clicks are picked up automatically from:
//   • any element with data-track="name" (see EVENT_LABELS in lib/stats.ts)
//   • WhatsApp links (wa.me), email links and Facebook / Instagram links
// Code can also call trackEvent("add_to_cart") directly.
//
// Share / ambassador links:
//   ?ref=JJ01         → counted under that ambassador, and the code is pre-filled at
//                       checkout for the next 15 days on that device
//   ?s=fb / ?utm_source=instagram → counted under that source

const VISIT_KEY = "gb-visit";
export const AMBASSADOR_KEY = "gb-ref";
// How long an ambassador's code is remembered after someone clicks their link.
const AMBASSADOR_DAYS = 15;

// Remember the code (with the date it was clicked) on this device.
function rememberAmbassador(code: string) {
  try {
    localStorage.setItem(AMBASSADOR_KEY, JSON.stringify({ code: code.toUpperCase(), at: Date.now() }));
  } catch {
    /* storage unavailable */
  }
}

// The ambassador code from a link clicked in the last 15 days, or "".
// The newest link wins if someone clicks two ambassadors' links.
export function getAmbassadorCode(): string {
  try {
    const saved = JSON.parse(localStorage.getItem(AMBASSADOR_KEY) || "null");
    if (!saved?.code) return "";
    if (Date.now() - Number(saved.at || 0) > AMBASSADOR_DAYS * 86400000) {
      localStorage.removeItem(AMBASSADOR_KEY);
      return "";
    }
    return String(saved.code);
  } catch {
    return "";
  }
}

function send(payload: Record<string, unknown>) {
  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", new Blob([body], { type: "text/plain" }));
    } else {
      fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {
    /* stats must never break the page */
  }
}

export function trackEvent(name: string) {
  if (typeof window === "undefined" || window.location.pathname.startsWith("/admin")) return;
  send({ t: "ev", n: name, p: window.location.pathname });
}

function classify(target: Element): string | null {
  const tagged = target.closest("[data-track]");
  if (tagged) return tagged.getAttribute("data-track");
  const link = target.closest("a");
  const href = link?.getAttribute("href") || "";
  if (/wa\.me|whatsapp\.com/i.test(href)) return "whatsapp";
  if (href.startsWith("mailto:")) return "email";
  if (/facebook\.com|instagram\.com/i.test(href)) return "social";
  return null;
}

export default function Tracker() {
  const pathname = usePathname();

  // Page view on every page change.
  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    let first = false;
    let tag = "";
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = (params.get("ref") || "").trim();
      if (ref) rememberAmbassador(ref);
      tag = ref ? `amb:${ref}` : params.get("utm_source") || params.get("s") || "";
      first = !sessionStorage.getItem(VISIT_KEY);
      if (first) sessionStorage.setItem(VISIT_KEY, "1");
    } catch {
      first = true;
    }
    send({ t: "pv", p: pathname, r: first ? document.referrer : "", g: tag, f: first });
  }, [pathname]);

  // Clicks anywhere on the page.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (window.location.pathname.startsWith("/admin")) return;
      const name = e.target instanceof Element ? classify(e.target) : null;
      if (name) trackEvent(name);
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
