import fs from "fs";
import path from "path";
import { list } from "@vercel/blob";

// Catch photos uploaded from the back office (/admin/gallery) live in the
// Vercel Blob store under "gallery/". The older photos in public/catches
// still show too, after the uploaded ones.

export const GALLERY_PREFIX = "gallery/";

export type GalleryPhoto = { url: string; uploadedAt: string };

// Newest first. Returns [] if the Blob store isn't connected or can't be reached,
// so the homepage never breaks because of the gallery.
export async function listGalleryPhotos(): Promise<GalleryPhoto[]> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return [];
  try {
    const photos: GalleryPhoto[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: GALLERY_PREFIX, limit: 1000, cursor });
      for (const blob of page.blobs) {
        photos.push({ url: blob.url, uploadedAt: new Date(blob.uploadedAt).toISOString() });
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return photos.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  } catch (error) {
    console.error("GALLERY: could not list photos:", error);
    return [];
  }
}

// ---------------------------------------------------------------------------
// All catch photos: uploaded ones (newest first), then public/catches.


export type CatchPhoto = { url: string; uploadedAt?: string };

export function listStaticCatchPhotos(): CatchPhoto[] {
  try {
    return fs
      .readdirSync(path.join(process.cwd(), "public", "catches"))
      .filter((file) => /\.(jpe?g|png|webp)$/i.test(file))
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      .map((file) => ({ url: `/catches/${encodeURIComponent(file)}` }));
  } catch {
    return [];
  }
}

export async function listAllCatchPhotos(): Promise<CatchPhoto[]> {
  return [...(await listGalleryPhotos()), ...listStaticCatchPhotos()];
}

// Today's date in South Africa, e.g. "2026-12-10".
export function saToday(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Africa/Johannesburg" });
}

// Small seeded random generator, so "today's pick" is the same all day for
// everyone and changes at midnight (SA time).
function seededRandom(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// The homepage strip: photos uploaded in the last 7 days always show first,
// then a different random mix of the rest every day.
export function dailyPick(photos: CatchPhoto[], count = 16, today = saToday()): CatchPhoto[] {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const fresh = photos.filter((p) => p.uploadedAt && Date.parse(p.uploadedAt) >= weekAgo);
  const rest = photos.filter((p) => !fresh.includes(p));

  const random = seededRandom(today);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [...fresh, ...rest].slice(0, Math.max(count, fresh.length));
}
