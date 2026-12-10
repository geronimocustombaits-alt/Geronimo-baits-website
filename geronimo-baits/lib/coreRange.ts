// The core range shown on the homepage: the 4 baits and 4 colours the
// public shop sells right now (see WEB_SHOP_RANGE in lib/shop.ts).
// Photos come from public/product-images/<SKU>.jpeg, colour swatches from
// public/colours/<CODE>.webp. Prices and stock still come from the sheet.

export type CoreColour = {
  code: string;
  name: string;
  was?: string;
  story: string;
  bestFor: string;
};

export type CoreBait = {
  code: string;
  name: string;
  size: string;
  perPack: number;
  style: string;
  pitch: string;
  // SKU ending after the colour code, e.g. "45-12" for WV-BM-45-12
  skuTail: string;
  // the word the shop uses to pick this bait's category
  shopKey: string;
};

export const CORE_COLOURS: CoreColour[] = [
  {
    code: "BM",
    name: "Black Magic",
    was: "Junebug",
    story: "Deep purple with blue flake. A dark, solid silhouette fish find in any water.",
    bestFor: "Muddy water · low light",
  },
  {
    code: "BWM",
    name: "Bushveld Watermelon",
    was: "Watermelon Red",
    story: "Bushveld green with red flake. Looks like food in almost every dam in SA.",
    bestFor: "All-rounder · clear to stained",
  },
  {
    code: "SS",
    name: "SA Special",
    story: "Near-black with red and purple flake. Our own blend, made for SA waters.",
    bestFor: "Overcast · stained water",
  },
  {
    code: "JC",
    name: "Jungle Camo",
    was: "Green Pumpkin",
    story: "Natural green pumpkin with black pepper. Subtle and natural for clear days.",
    bestFor: "Clear water · bright sun",
  },
];

export const CORE_BAITS: CoreBait[] = [
  {
    code: "WV",
    name: "Warviper",
    size: '4.5"',
    perPack: 12,
    style: "Jerkbait",
    pitch: "A forked-tail jerkbait that darts and glides. Rig weightless and twitch it.",
    skuTail: "45-12",
    shopKey: "warviper",
  },
  {
    code: "WC",
    name: "Warcraw",
    size: '3.3"',
    perPack: 8,
    style: "Craw",
    pitch: "Flapping claws on the drop. Texas-rig it into cover or drag it on a jig.",
    skuTail: "33-08",
    shopKey: "warcraw",
  },
  {
    code: "WB",
    name: "Warbomb",
    size: '4.3"',
    perPack: 6,
    style: "Creature",
    pitch: "A bulky creature bait that punches through weed and moves water.",
    skuTail: "43-06",
    shopKey: "warbomb",
  },
  {
    code: "AP",
    name: "Apache Stick",
    size: '5"',
    perPack: 10,
    style: "Stick bait",
    pitch: "The do-it-all stick bait. Wacky, Texas or Neko. It just gets bit.",
    skuTail: "5-10",
    shopKey: "apache",
  },
];

export const skuFor = (bait: CoreBait, colourCode: string) =>
  `${bait.code}-${colourCode}-${bait.skuTail}`;

// Which colours to throw in which conditions (homepage guide + shop).
export const CONDITION_COLOURS: Record<string, string[]> = {
  muddy: ["BM", "SS"],
  clear: ["JC", "BWM"],
  morning: ["BM", "BWM"],
  overcast: ["SS", "BWM"],
};

export const colourByCode = (code: string) =>
  CORE_COLOURS.find((colour) => colour.code === code);
