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
