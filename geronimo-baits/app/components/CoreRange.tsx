"use client";

import { useState } from "react";
import { CORE_BAITS, CORE_COLOURS, skuFor, type CoreBait } from "@/lib/coreRange";

// Live price and stock per SKU, read from the Products sheet by the homepage.
export type SkuInfo = Record<string, { price: number; stock: number }>;

function BaitCard({ bait, info }: { bait: CoreBait; info: SkuInfo }) {
  // Start on the first colour that's in stock, so the card shows a bait you can buy.
  const firstInStock =
    CORE_COLOURS.find((c) => (info[skuFor(bait, c.code)]?.stock ?? 0) > 0)?.code ??
    CORE_COLOURS[0].code;
  const [colourCode, setColourCode] = useState(firstInStock);

  const colour = CORE_COLOURS.find((c) => c.code === colourCode) ?? CORE_COLOURS[0];
  const sku = skuFor(bait, colourCode);
  const live = info[sku];
  const prices = CORE_COLOURS.map((c) => info[skuFor(bait, c.code)]?.price).filter(
    (p): p is number => typeof p === "number" && p > 0
  );
  const fromPrice = prices.length ? Math.min(...prices) : undefined;

  return (
    <article className="group relative flex w-[82%] shrink-0 snap-center flex-col sm:w-auto overflow-hidden rounded-3xl border border-green-500/25 bg-gradient-to-b from-zinc-950 to-black transition duration-300 hover:-translate-y-1 hover:border-green-500 hover:shadow-[0_0_40px_rgba(34,197,94,0.25)]">
      {/* Bait photo: changes with the chosen colour */}
      <div className="relative aspect-[4/3] overflow-hidden bg-white">
        <img
          key={sku}
          src={`/product-images/${sku}.jpeg`}
          alt={`${bait.name} ${bait.size} in ${colour.name}`}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <span className="absolute left-3 top-3 rounded-full bg-black/85 px-3 py-1 font-condensed text-sm font-bold uppercase tracking-widest text-green-400">
          {bait.style}
        </span>
        {live && live.stock <= 0 && (
          <span className="absolute right-3 top-3 rounded-full bg-red-600 px-3 py-1 font-condensed text-sm font-bold uppercase tracking-wider text-white">
            Sold out
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-4xl uppercase leading-none tracking-wide text-white">
            {bait.name}
          </h3>
          {fromPrice !== undefined && (
            <p className="shrink-0 font-condensed text-2xl font-bold text-green-400">
              R{fromPrice}
            </p>
          )}
        </div>

        <p className="mt-1 font-condensed text-lg font-semibold uppercase tracking-wider text-gray-400">
          {bait.size} · {bait.perPack} per pack
        </p>

        <p className="mt-4 text-gray-300">{bait.pitch}</p>

        {/* Colour picker */}
        <div className="mt-6">
          <p className="font-condensed text-sm font-bold uppercase tracking-widest text-gray-400">
            Colour: <span className="text-white">{colour.name}</span>
          </p>
          <div className="mt-3 flex gap-3">
            {CORE_COLOURS.map((c) => {
              const out = (info[skuFor(bait, c.code)]?.stock ?? 1) <= 0;
              const active = c.code === colourCode;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setColourCode(c.code)}
                  data-track="colour_swatch"
                  title={`${c.name}${out ? " (sold out)" : ""}`}
                  aria-label={`Show ${c.name}`}
                  aria-pressed={active}
                  className={`relative h-12 w-12 overflow-hidden rounded-full border-2 transition ${
                    active
                      ? "scale-110 border-green-400 shadow-[0_0_14px_rgba(74,222,128,0.7)]"
                      : "border-white/20 hover:border-white/60"
                  } ${out ? "opacity-40" : ""}`}
                >
                  <img src={`/colours/${c.code}.webp`} alt="" className="h-full w-full object-cover" />
                  {out && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="h-0.5 w-full rotate-45 bg-white/80" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <a
          href={`/baits?bait=${bait.shopKey}`}
          data-track="bait_card"
          className="mt-auto block pt-6"
        >
          <span className="block rounded-2xl bg-green-500 px-6 py-4 text-center font-condensed text-xl font-bold uppercase tracking-wider text-black transition group-hover:bg-green-400">
            Shop {bait.name}s →
          </span>
        </a>
      </div>
    </article>
  );
}

export default function CoreRange({ info }: { info: SkuInfo }) {
  return (
    <div className="-mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-4">
      {CORE_BAITS.map((bait) => (
        <BaitCard key={bait.code} bait={bait} info={info} />
      ))}
    </div>
  );
}
