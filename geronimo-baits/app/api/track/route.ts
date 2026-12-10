import { NextResponse } from "next/server";
import {
  dayKey,
  deviceType,
  EVENT_LABELS,
  isBot,
  keepFor,
  saDate,
  statsDb,
  trafficSource,
  visitorId,
} from "@/lib/stats";

// Receives page views and clicks from the public site (app/components/Tracker.tsx).
// Always answers 204 quickly; a stats problem must never affect the shop.

type Body = {
  t?: "pv" | "ev"; // page view or event
  p?: string; // path
  n?: string; // event name
  r?: string; // referrer
  g?: string; // tag: utm_source / s= / amb:CODE
  f?: boolean; // first page of this visit
};

const clean = (value: unknown, max = 80) => String(value ?? "").slice(0, max);

export async function POST(req: Request) {
  const db = statsDb();
  const userAgent = req.headers.get("user-agent") || "";
  if (!db || isBot(userAgent)) return new NextResponse(null, { status: 204 });

  let body: Body = {};
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 204 });
  }

  const path = clean(body.p, 120).split("?")[0] || "/";
  if (path.startsWith("/admin") || path.startsWith("/api")) return new NextResponse(null, { status: 204 });

  const day = saDate();
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const pipe = db.pipeline();
  const touched: string[] = [];
  const hincr = (part: string, field: string) => {
    const key = dayKey(day, part);
    pipe.hincrby(key, field, 1);
    touched.push(key);
  };

  try {
    if (body.t === "pv") {
      pipe.incr(dayKey(day, "pv"));
      pipe.pfadd(dayKey(day, "uv"), visitorId(ip, userAgent, day));
      touched.push(dayKey(day, "pv"), dayKey(day, "uv"));
      hincr("pages", path);

      // Source, device and ambassador are counted once per visit.
      if (body.f) {
        pipe.incr(dayKey(day, "visits"));
        touched.push(dayKey(day, "visits"));
        const host = new URL(req.url).hostname;
        const { source, ambassador } = trafficSource({ tag: clean(body.g, 40), referrer: clean(body.r, 300), ownHost: host });
        hincr("src", source);
        hincr("dev", deviceType(userAgent));
        if (ambassador) hincr("amb", ambassador);
      }
    } else if (body.t === "ev") {
      const name = clean(body.n, 40).toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (name && EVENT_LABELS[name]) hincr("ev", name);
    }

    keepFor(pipe, [...new Set(touched)]);
    await pipe.exec();
  } catch (error) {
    console.error("STATS: could not record:", error);
  }
  return new NextResponse(null, { status: 204 });
}
