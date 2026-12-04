import { NextResponse } from "next/server";
import { fetchProductsFromSheet } from "@/lib/sheets";
import { rateLimit, clientKey } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!rateLimit(`products:${clientKey(req)}`, 60)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const products = await fetchProductsFromSheet();
  // No CDN caching here: the catalog is edited live in Google Sheets and a
  // shared-cache copy previously went stale. Freshness is handled by the
  // short in-memory cache inside fetchProductsFromSheet instead.
  return NextResponse.json(
    { products },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
