import type { Metadata } from "next";
import Link from "next/link";
import GalleryGrid from "../components/GalleryGrid";
import CartButton from "../components/CartButton";
import { LegalFooter } from "../components/SiteFooter";
import { listAllCatchPhotos } from "@/lib/gallery";
import ShareButtons from "../components/ShareButtons";

export const metadata: Metadata = {
  title: "Hunt Gallery",
  description:
    "Real bass caught on Geronimo Baits by South African anglers. Hand-poured soft plastics, built to hunt.",
};

// Always fresh, so photos uploaded in the back office show straight away.
export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const photos = (await listAllCatchPhotos()).map((photo) => photo.url);

  return (
    <main className="min-h-screen bg-black text-white">
      <nav className="sticky top-0 z-50 border-b border-green-500/20 bg-black/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" className="whitespace-nowrap font-display text-lg tracking-[0.06em] min-[360px]:text-xl sm:tracking-[0.15em] sm:text-3xl">
            GERONIMO <span className="text-green-500">BAITS</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="hidden font-condensed text-lg font-bold uppercase tracking-wider text-gray-300 hover:text-green-400 sm:inline"
            >
              ← Home
            </Link>
            <a
              href="/baits"
              className="whitespace-nowrap rounded-2xl bg-green-500 px-3 py-2 font-condensed text-base font-bold uppercase tracking-wider text-black transition hover:bg-green-400 sm:px-6 sm:text-lg"
            >
              Shop baits
            </a>
            <CartButton />
          </div>
        </div>
      </nav>

      <section className="px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 text-center">
            <p className="font-condensed text-lg font-bold uppercase tracking-[0.4em] text-green-500">
              On the water
            </p>
            <h1 className="mt-3 text-6xl uppercase md:text-7xl">
              The Hunt <span className="text-green-500">Gallery</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-300">
              {photos.length} bass and counting, caught on Geronimo baits by anglers all over South Africa.
              Tap a photo to see it big.
            </p>
          </div>

          <GalleryGrid photos={photos} />

          <div className="mt-14 rounded-3xl border border-green-500/40 bg-gradient-to-b from-green-950/30 to-black p-8 text-center md:p-12">
            <h2 className="text-4xl uppercase md:text-5xl">
              Caught one on <span className="text-green-500">Geronimo?</span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-gray-300">
              Send us your photo on WhatsApp and we&apos;ll add it to the gallery.
            </p>
            <a
              href={`https://wa.me/27675380595?text=${encodeURIComponent("Hi Geronimo Baits, here's my catch for the Hunt Gallery!")}`}
              target="_blank"
              rel="noopener noreferrer"
              data-track="send_catch"
              className="mt-8 inline-block rounded-2xl bg-green-500 px-10 py-4 font-condensed text-xl font-bold uppercase tracking-wider text-black transition hover:bg-green-400"
            >
              Send your catch
            </a>
          </div>

          <div className="mt-12 text-center">
            <p className="font-condensed text-lg font-bold uppercase tracking-[0.3em] text-gray-400">Share the gallery</p>
            <ShareButtons path="/gallery" text="Look at these bass caught on Geronimo Baits 🎣" className="mt-4" />
          </div>
        </div>
      </section>

      <LegalFooter />
    </main>
  );
}
