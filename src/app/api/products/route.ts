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
  return NextResponse.json(
    { products },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } }
  );
}
