import { parseCsv } from "@/lib/ordersSheet";
import { inWebShopRange, shopColour } from "@/lib/shop";

// Reads the published Products sheet. Columns (in order):
// SKU, BAIT, COLOUR, SIZE, PRICE, STOCK QTY, VISIBLE
const PRODUCTS_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSZg4baA_z5JAr8cRe3DLuGNvIQVSsuI_J9RGUBXktXqQ6ksEKkJtL3nCpwgZ3nVwes4I4p62P-jHdz/pub?gid=1875945709&single=true&output=csv";

export type Product = {
  sku: string;
  bait: string;
  colour: string;
  size: string;
  price: string;
  stockQty: string;
  visible: string;
  // Shop only: the original colour name shown under the new one, e.g. "Green Pumpkin".
  colourAlt?: string;
};

// The CSV parser already handles quoting, so inch marks like 5" are kept.
const clean = (value: string | undefined) =>
  String(value ?? "").replace(/\\"/g, '"').replace(/\\/g, "").trim();

// Only visible products with a real SKU (contains "-", not the header row).
export async function fetchProducts(): Promise<Product[]> {
  const response = await fetch(PRODUCTS_CSV_URL, { cache: "no-store" });
  if (!response.ok) throw new Error(`Products sheet returned ${response.status}`);

  return parseCsv(await response.text())
    .map((row) => row.map(clean))
    .filter((row) => row.length >= 7 && row[0] && row[0].includes("-") && !row[0].includes("SKU"))
    // Skip stray header rows (e.g. a SKU typed over a "Bait | Colour | ..." header),
    // which would otherwise show up as a product and a "Bait" category.
    .filter((row) => row[1].toLowerCase() !== "bait" && row[2].toLowerCase() !== "colour")
    .map((row) => ({
      sku: row[0],
      bait: row[1],
      colour: row[2],
      size: row[3],
      price: row[4],
      stockQty: row[5],
      visible: row[6] || "TRUE",
    }))
    .filter((product) => product.visible.toUpperCase() !== "FALSE");
}

// Products the public shop sells: visible AND inside WEB_SHOP_RANGE (lib/shop.ts).
// Used by the shop pages and when placing an order, so a hidden product can't
// be bought even by someone who knows its SKU.
export async function fetchShopProducts(): Promise<Product[]> {
  // Also swaps in the shop's colour names (lib/shop.ts COLOUR_NAMES), so the
  // page, the order emails and the Orders sheet all use the same name.
  return (await fetchProducts())
    .filter((product) => inWebShopRange(product.sku))
    .map((product) => ({ ...product, ...shopColour(product.sku, product.colour) }));
}
