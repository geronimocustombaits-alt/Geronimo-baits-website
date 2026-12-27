import { statsDb } from "@/lib/stats";

// Limits how often one internet address can do something (log in, order...).
// Counts live in the Upstash database that also holds the Stats. If that
// database is missing or down, requests are allowed: a hiccup there must never
// stop a customer ordering or lock you out of the back office.

export function clientIp(req: Request): string {
  return (
    req.headers.get("x-real-ip")?.trim() ||
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "unknown"
  );
}

// Adds one to the count and says whether it's now over the limit.
export async function overLimit(name: string, id: string, max: number, seconds: number): Promise<boolean> {
  const db = statsDb();
  if (!db) return false;
  try {
    const window = Math.floor(Date.now() / 1000 / seconds);
    const key = `rl:${name}:${id}:${window}`;
    const [count] = await db.pipeline().incr(key).expire(key, seconds).exec<[number, number]>();
    return Number(count) > max;
  } catch (error) {
    console.error("RATE LIMIT: not checked:", error);
    return false;
  }
}
