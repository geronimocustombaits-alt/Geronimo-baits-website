"use client";

import { useEffect, useRef, useState } from "react";
import AdminNav from "../AdminNav";

// Upload catch photos for the Hunt Gallery on the homepage.
// Photos are shrunk on the phone/PC before uploading (max 1600 px, JPEG),
// so they upload fast and load fast on the site. Newest show first.

type Photo = { url: string; uploadedAt: string };

const MAX_SIDE = 1600;

// Resize + re-encode in the browser. Also fixes sideways phone photos,
// because createImageBitmap applies the photo's rotation info.
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't read photo"))), "image/jpeg", 0.82)
  );
}

export default function GalleryAdminPage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // Fetch the uploaded photos; state is only set in the promise callback.
  function load() {
    return fetch("/api/admin/gallery", { cache: "no-store" })
      .then((res) => res.json())
      .catch(() => ({ success: false, error: "Couldn't load photos" }))
      .then((data) => {
        if (!data.success) setError(data.error || "Couldn't load photos");
        else {
          setPhotos(data.photos || []);
          setError("");
        }
        setLoading(false);
      });
  }

  useEffect(() => {
    load();
  }, []);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError("");
    const list = Array.from(files);
    let done = 0;
    const failed: string[] = [];

    // One at a time keeps each upload small and shows progress.
    for (const file of list) {
      setStatus(`Uploading ${done + 1} of ${list.length}…`);
      try {
        const small = await shrink(file);
        const form = new FormData();
        form.append("photos", new File([small], "catch.jpg", { type: "image/jpeg" }));
        const res = await fetch("/api/admin/gallery", { method: "POST", body: form });
        const data = await res.json().catch(() => ({ success: false }));
        if (!data.success) failed.push(file.name);
      } catch {
        failed.push(file.name);
      }
      done++;
    }

    setStatus(
      failed.length
        ? `${list.length - failed.length} uploaded, ${failed.length} failed: ${failed.join(", ")}`
        : `${list.length} photo${list.length === 1 ? "" : "s"} added to the gallery ✓`
    );
    setBusy(false);
    if (input.current) input.current.value = "";
    load();
  }

  async function remove(photo: Photo) {
    if (!window.confirm("Remove this photo from the website gallery? This can't be undone.")) return;
    const res = await fetch("/api/admin/gallery", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: photo.url }),
    });
    const data = await res.json().catch(() => ({ success: false }));
    if (!data.success) setError(data.error || "Couldn't remove the photo");
    load();
  }

  return (
    <main className="admin-bg min-h-screen px-4 py-10 text-white md:px-6">
      <section className="mx-auto max-w-7xl">
        <AdminNav
          current="/admin/gallery"
          title="HUNT GALLERY"
          subtitle="Add catch photos to the gallery on the homepage. New photos show first."
        />

        <div className="rounded-3xl border border-green-500/40 bg-black/80 p-6 text-center md:p-10">
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => upload(e.target.files)}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="w-full rounded-2xl bg-green-500 px-8 py-6 text-2xl font-black tracking-wider text-black transition hover:bg-green-400 disabled:opacity-60 sm:w-auto"
          >
            {busy ? "UPLOADING…" : "📷 ADD PHOTOS"}
          </button>
          <p className="mt-4 text-sm text-gray-400">
            Pick one or many photos from your phone or PC. They&apos;re resized automatically and go live within a
            minute.
          </p>
          {status && <p className="mt-4 font-bold text-green-400">{status}</p>}
          {error && <p className="mt-4 font-bold text-red-400">{error}</p>}
        </div>

        <h2 className="mt-10 text-2xl tracking-wider text-green-500">
          UPLOADED PHOTOS {photos.length > 0 && <span className="text-gray-400">({photos.length})</span>}
        </h2>

        {loading ? (
          <p className="mt-4 text-gray-400">Loading…</p>
        ) : photos.length === 0 ? (
          <p className="mt-4 text-gray-400">
            No uploaded photos yet. The gallery is still showing the original catch photos.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {photos.map((photo) => (
              <div key={photo.url} className="group relative overflow-hidden rounded-2xl border border-green-500/30">
                <img src={photo.url} alt="" className="aspect-[3/4] w-full object-cover" loading="lazy" />
                <button
                  type="button"
                  onClick={() => remove(photo)}
                  className="absolute right-2 top-2 rounded-lg bg-black/80 px-3 py-1 text-xs font-black text-red-400 hover:bg-red-500 hover:text-black"
                >
                  REMOVE
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
