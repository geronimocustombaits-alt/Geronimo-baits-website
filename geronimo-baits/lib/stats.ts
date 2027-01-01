import { createHash } from "crypto";
import { Redis } from "@upstash/redis";

// Website statistics, stored in Upstash Redis (connected in Vercel → Storage).
// Everything is counted per South African day under keys like
//   st:2026-12-10:pv      page views
//   st:2026-12-10:uv      unique visitors (HyperLogLog, no personal data kept)
//   st:2026-12-10:pages   views per page
//   st:2026-12-10:src     visits per traffic source
//   st:2026-12-10:dev     visits per device type
//   st:2026-12-10:ev      clicks / actions (whatsapp, add_to_cart, share...)
//   st:2026-12-10:amb     visits per ambassador code
// Keys expire after ~13 months.

const KEEP_SECONDS = 400 * 24 * 60 * 60;

let client: Redis | null | undefined;
export function statsDb(): Redis | null {
  if (client !== undefined) return client;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  client = url && token ? new Redis({ url, token }) : null;
  return client;
}

export const saDate = (date = new Date()) =>
  date.toLocaleDateString("en-CA", { timeZone: "Africa/Johannesburg" });

export const dayKey = (day: string, part: string) => `st:${day}:${part}`;

// A visitor is a hash of IP + browser + day: counts unique people per day
// without storing anything that identifies them.
export function visitorId(ip: string, userAgent: string, day: string) {
  const salt = process.env.STATS_SALT || process.env.ADMIN_PASSWORD || "geronimo";
  return createHash("sha256").update(`${salt}|${day}|${ip}|${userAgent}`).digest("hex").slice(0, 20);
}

export function deviceType(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|(android(?!.*mobile))/.test(ua)) return "Tablet";
  if (/mobi|iphone|android/.test(ua)) return "Phone";
  return "Computer";
}

export function isBot(userAgent: string) {
  return !userAgent || /bot|crawl|spider|slurp|facebookexternalhit|whatsapp\/|preview|monitor|headless|lighthouse|vercel/i.test(
    userAgent
  );
}

const SOURCE_NAMES: [RegExp, string][] = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$|^fb$|^facebook$/, "Facebook"],
  [/(^|\.)instagram\.com$|^ig$|^instagram$/, "Instagram"],
  [/(^|\.)(whatsapp\.com|wa\.me)$|^wa$|^whatsapp$/, "WhatsApp"],
  [/(^|\.)google\.|^google$/, "Google"],
  [/(^|\.)bing\.com$|^bing$/, "Bing"],
  [/(^|\.)tiktok\.com$|^tiktok$/, "TikTok"],
  [/(^|\.)(youtube\.com|youtu\.be)$|^youtube$/, "YouTube"],
  [/^share/, "Shared link"],
];

// Where a visit came from: ?ref= ambassador code, ?utm_source / ?s= tag,
// or the page the visitor clicked through from.
export function trafficSource(opts: { tag?: string; referrer?: string; ownHost?: string }): {
  source: string;
  ambassador?: string;
} {
  const tag = (opts.tag || "").trim().toLowerCase();
  if (tag.startsWith("amb:")) {
    const code = tag.slice(4).toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
    if (code) return { source: "Ambassador link", ambassador: code };
  }
  if (tag) {
    for (const [pattern, name] of SOURCE_NAMES) if (pattern.test(tag)) return { source: name };
    return { source: `Tagged: ${tag.slice(0, 30)}` };
  }
  let host = "";
  try {
    host = opts.referrer ? new URL(opts.referrer).hostname.toLowerCase() : "";
  } catch {
    host = "";
  }
  if (!host || (opts.ownHost && host.endsWith(opts.ownHost.replace(/^www\./, "")))) {
    return { source: "Direct (typed, WhatsApp, bookmark)" };
  }
  for (const [pattern, name] of SOURCE_NAMES) if (pattern.test(host)) return { source: name };
  return { source: host.replace(/^www\./, "") };
}

export function keepFor(pipeline: { expire: (key: string, seconds: number) => unknown }, keys: string[]) {
  for (const key of keys) pipeline.expire(key, KEEP_SECONDS);
}

// Friendly names for the Stats page.
export const EVENT_LABELS: Record<string, string> = {
  shop_range: "Shop the range (homepage)",
  hunt_box: "Build your Hunt Box",
  bait_card: "Shop button on a bait card",
  colour_swatch: "Colour swatch tapped",
  water_guide: "Water conditions guide",
  add_to_cart: "Add to cart",
  open_cart: "Cart opened (top right)",
  checkout: "Secure checkout pressed",
  order_placed: "Order placed (sent to PayFast)",
  payment_success: "Payment success page",
  whatsapp: "WhatsApp chat opened",
  stockist_enquiry: "Tackle shop enquiry (WhatsApp)",
  send_catch: "Send your catch (WhatsApp)",
  email: "Email link",
  social: "Facebook / Instagram link",
  gallery_open: "Gallery photo opened",
  view_gallery: "View all catches",
  share_native: "Shared (phone share menu)",
  share_whatsapp: "Shared on WhatsApp",
  share_facebook: "Shared on Facebook",
  share_copy: "Link copied",
};
