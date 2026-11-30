import { NextResponse } from "next/server";
import { fetchProducts, fetchShopProducts } from "@/lib/products";

// /api/products            → what the public shop sells (core launch range)
// /api/products?range=all  → everything visible on the Website tab (scanner fallback)
export async function GET(req: Request) {
  try {
    const all = new URL(req.url).searchParams.get("range") === "all";
    return NextResponse.json(all ? await fetchProducts() : await fetchShopProducts());
  } catch (error) {
    console.error("PRODUCTS ERROR:", error);
    return NextResponse.json({ error: "Could not fetch Google Sheet" }, { status: 500 });
  }
}
