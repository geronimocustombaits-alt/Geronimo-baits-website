// Shop settings shared by the shop page (browser) and the server.
// Change prices here and both sides stay in step.

export const LOCKER_METHOD = "PUDO Locker";
export const DOOR_METHOD = "PUDO Door-to-Door";
export const COLLECTION_METHOD = "Collection";

// Browser storage key for the last placed order (shown on the success page).
export const LAST_ORDER_KEY = "gb-last-order";
// Browser storage key for the saved cart and checkout details.
export const SAVED_CART_KEY = "gb-cart-v1";

// PUDO Locker (locker to locker) price depends on how many packs are sent.
// Tiers are checked top to bottom: the first one the order fits in is used.
export const LOCKER_RATES = [
  { maxPacks: 3, price: 70 },          // 1–3 packs
  { maxPacks: 19, price: 80 },         // 4–19 packs
  { maxPacks: Infinity, price: 100 },  // 20+ packs
];

const FIXED_RATES: Record<string, number> = {
  [DOOR_METHOD]: 110,
  [COLLECTION_METHOD]: 0,
};

export const DELIVERY_METHODS = [LOCKER_METHOD, DOOR_METHOD, COLLECTION_METHOD];

// Which products the PUBLIC shop sells. Dealers and the back office still see
// everything that's visible on the Website tab, so coreshots, Warchins etc.
// stay orderable for shops while the website launches with the core range.
// SKUs look like WV-BWM-45-12: bait code first, colour code second.
//   baits:   WV Warviper, WC Warcraw, WB Warbomb, AP Apache Stick
//   colours: BM Junebug/Black Magic, BWM Watermelon Red/Bushveld Watermelon,
//            SS SA Special, JC Green Pumpkin/Jungle Camo
// To add coreshots later, add "CS" to baits and their colour codes to colours.
// Set this to null to sell everything that's visible on the Website tab.
export const WEB_SHOP_RANGE: { baits: string[]; colours: string[] } | null = {
  baits: ["WV", "WC", "WB", "AP"],
  colours: ["BM", "BWM", "SS", "JC"],
};

// Colour names the shop shows, by the colour code in the SKU. The new Geronimo
// name is shown big, with the original name in brackets underneath, e.g.
//   Jungle Camo
//   (Green Pumpkin)
// The sheet keeps its own names, so dealer orders, labels and Zoho don't change.
// Colours not listed here show exactly as they're written in the sheet.
export const COLOUR_NAMES: Record<string, { name: string; was?: string }> = {
  BM: { name: "Black Magic", was: "Junebug" },
  BWM: { name: "Bushveld Watermelon", was: "Watermelon Red" },
  JC: { name: "Jungle Camo", was: "Green Pumpkin" },
  SS: { name: "SA Special" },
};

export function shopColour(sku: string, sheetColour: string): { colour: string; colourAlt: string } {
  const code = sku.trim().toUpperCase().split("-")[1] || "";
  const entry = COLOUR_NAMES[code];
  if (!entry) return { colour: sheetColour, colourAlt: "" };
  return { colour: entry.name, colourAlt: entry.was || "" };
}

export function inWebShopRange(sku: string): boolean {
  if (!WEB_SHOP_RANGE) return true;
  const [bait, colour] = sku.trim().toUpperCase().split("-");
  return WEB_SHOP_RANGE.baits.includes(bait) && WEB_SHOP_RANGE.colours.includes(colour);
}

export const HUNT_BOXES = [
  { name: "SCOUT BOX", size: 3, description: "Perfect starter selection." },
  { name: "HUNTER BOX", size: 5, description: "Built for a serious session." },
  { name: "WAR BOX", size: 8, description: "Full attack mode." },
];

export type DeliveryAddress = {
  street: string;
  suburb: string;
  city: string;
  postalCode: string;
};

export type SelectedLocker = {
  code: string;
  name: string;
  address: string;
};

export function lockerRateFor(packCount: number): number {
  const tier = LOCKER_RATES.find((t) => packCount <= t.maxPacks);
  return (tier ?? LOCKER_RATES[LOCKER_RATES.length - 1]).price;
}

export function shippingCostFor(deliveryMethod: string, packCount: number): number {
  if (deliveryMethod === LOCKER_METHOD) return lockerRateFor(Math.max(packCount, 1));
  return FIXED_RATES[deliveryMethod] ?? 0;
}

// Text for the delivery dropdown, e.g. "PUDO Locker (R70)".
export function deliveryLabel(deliveryMethod: string, packCount: number): string {
  const cost = shippingCostFor(deliveryMethod, packCount);
  return `${deliveryMethod} ${cost > 0 ? `(R${cost})` : "(Free)"}`;
}

// Money helpers: prices like R89.99 add up with tiny rounding errors
// (3 x 89.99 = 269.96999...), so totals are rounded to the cent.
export const roundRand = (n: number) => Math.round(n * 100) / 100;

// R60 stays "R60"; R89.99 or R269.97 show the cents.
export function formatRand(value: number | string): string {
  const n = roundRand(Number(value) || 0);
  return `R${Number.isInteger(n) ? n : n.toFixed(2)}`;
}
