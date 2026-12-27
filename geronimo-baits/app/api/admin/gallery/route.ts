import { NextResponse } from "next/server";
import { del, put } from "@vercel/blob";
import { GALLERY_PREFIX, listGalleryPhotos } from "@/lib/gallery";
import { isAdminRequest } from "@/lib/adminAuth";

// Back office gallery: list, upload and delete catch photos.
// Only reachable when logged in to the back office (see proxy.ts).

const MAX_BYTES = 4 * 1024 * 1024; // photos are shrunk in the browser first, so this is plenty

// Real photo types only. SVG is left out: it can carry scripts.
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

function notLoggedIn() {
  return NextResponse.json({ success: false, error: "Not logged in" }, { status: 401 });
}

function storeMissing() {
  return NextResponse.json(
    { success: false, error: "Photo storage isn't connected (BLOB_READ_WRITE_TOKEN missing in Vercel)." },
    { status: 500 }
  );
}

export async function GET(req: Request) {
  if (!(await isAdminRequest(req))) return notLoggedIn();
  if (!process.env.BLOB_READ_WRITE_TOKEN) return storeMissing();
  return NextResponse.json({ success: true, photos: await listGalleryPhotos() });
}

export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) return notLoggedIn();
  if (!process.env.BLOB_READ_WRITE_TOKEN) return storeMissing();

  const form = await req.formData();
  const files = form.getAll("photos").filter((f): f is File => f instanceof File);
  if (!files.length) {
    return NextResponse.json({ success: false, error: "No photos received" }, { status: 400 });
  }

  const uploaded: string[] = [];
  const failed: string[] = [];
  for (const [index, file] of files.entries()) {
    if (!PHOTO_TYPES.includes(file.type) || file.size > MAX_BYTES) {
      failed.push(file.name || `photo ${index + 1}`);
      continue;
    }
    try {
      const blob = await put(`${GALLERY_PREFIX}catch-${Date.now()}-${index}.jpg`, file, {
        access: "public",
        contentType: file.type || "image/jpeg",
        addRandomSuffix: true,
      });
      uploaded.push(blob.url);
    } catch (error) {
      console.error("GALLERY: upload failed:", error);
      failed.push(file.name || `photo ${index + 1}`);
    }
  }

  return NextResponse.json({ success: failed.length === 0, uploaded, failed });
}

export async function DELETE(req: Request) {
  if (!(await isAdminRequest(req))) return notLoggedIn();
  if (!process.env.BLOB_READ_WRITE_TOKEN) return storeMissing();

  const { url } = (await req.json().catch(() => ({}))) as { url?: string };
  // Only allow deleting gallery photos, nothing else in the store.
  if (!url || !new URL(url).pathname.startsWith(`/${GALLERY_PREFIX}`)) {
    return NextResponse.json({ success: false, error: "Not a gallery photo" }, { status: 400 });
  }
  await del(url);
  return NextResponse.json({ success: true });
}
