"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { trackEvent } from "./Tracker";

// Grid of catch photos. Tap one to open it big; arrows / swipe to move,
// Esc or tap outside to close.
export default function GalleryGrid({ photos }: { photos: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const touchX = useRef<number | null>(null);

  const close = useCallback(() => setOpen(null), []);
  const step = useCallback(
    (by: number) => setOpen((i) => (i === null ? i : (i + by + photos.length) % photos.length)),
    [photos.length]
  );

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, close, step]);

  return (
    <>
      <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5">
        {photos.map((url, index) => (
          <button
            key={url}
            type="button"
            onClick={() => {
              setOpen(index);
              trackEvent("gallery_open");
            }}
            className="group mb-3 block w-full overflow-hidden rounded-2xl border border-green-500/20 bg-zinc-950 transition hover:border-green-500"
            aria-label={`Open catch photo ${index + 1}`}
          >
            <img
              src={url}
              alt="Bass caught on a Geronimo bait"
              loading={index < 10 ? "eager" : "lazy"}
              decoding="async"
              className="block w-full transition duration-500 group-hover:scale-105"
            />
          </button>
        ))}
      </div>

      {open !== null && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4"
          onClick={close}
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
            touchX.current = null;
          }}
          role="dialog"
          aria-modal="true"
        >
          <img
            src={photos[open]}
            alt="Bass caught on a Geronimo bait"
            className="max-h-[85vh] max-w-full rounded-2xl border border-green-500/40 object-contain"
            onClick={(e) => e.stopPropagation()}
          />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              step(-1);
            }}
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-green-500/60 bg-black/70 px-4 py-3 text-2xl font-black text-green-400 hover:bg-green-500 hover:text-black md:left-8"
            aria-label="Previous photo"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              step(1);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-green-500/60 bg-black/70 px-4 py-3 text-2xl font-black text-green-400 hover:bg-green-500 hover:text-black md:right-8"
            aria-label="Next photo"
          >
            ›
          </button>

          <button
            type="button"
            onClick={close}
            className="absolute right-4 top-4 rounded-full border border-white/30 bg-black/70 px-4 py-2 font-condensed text-lg font-bold uppercase tracking-wider text-white hover:bg-white hover:text-black"
          >
            Close ✕
          </button>
          <p className="absolute bottom-4 left-1/2 -translate-x-1/2 font-condensed text-lg font-bold tracking-widest text-gray-400">
            {open + 1} / {photos.length}
          </p>
        </div>
      )}
    </>
  );
}
