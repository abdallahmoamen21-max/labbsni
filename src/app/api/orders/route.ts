import { NextResponse } from "next/server";
import { appendOrderToSheet, fetchProductsFromSheet } from "@/lib/sheets";
import { rateLimit, clientKey } from "@/lib/ratelimit";
import { cleanStr, isEgyptianMobile, sheetSafe, LIMITS } from "@/lib/validation";
import { GOVERNORATES } from "@/lib/governorates";
import { deliveryFeeFor } from "@/lib/delivery";
import type { OrderPayload } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!rateLimit(`orders:${clientKey(req)}`, 10, 60_000)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  let body: Partial<OrderPayload>;
  try {
    body = (await req.json()) as Partial<OrderPayload>;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  const name = cleanStr(body.customer_name, LIMITS.name);
  const mobile = cleanStr(body.mobile, LIMITS.mobile);
  const governorate = cleanStr(body.governorate, 60);
  const city = cleanStr(body.city_area, LIMITS.text);
  const address = cleanStr(body.address, LIMITS.text);
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, LIMITS.notes) : "";

  if (!name || !mobile || !isEgyptianMobile(mobile)) {
    return NextResponse.json({ ok: false, error: "invalid_customer" }, { status: 422 });
  }
  if (!governorate || !GOVERNORATES.some((g) => g.ar === governorate || g.en === governorate)) {
    return NextResponse.json({ ok: false, error: "invalid_governorate" }, { status: 422 });
  }
  if (!city || !address) {
    return NextResponse.json({ ok: false, error: "invalid_address" }, { status: 422 });
  }
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > LIMITS.items) {
    return NextResponse.json({ ok: false, error: "invalid_items" }, { status: 422 });
  }

  // Recompute the total on the server from the LIVE catalog prices (the
  // Sheet the admin edits) — never trust the client's total, and never a
  // stale bundled price list: an admin price edit must apply to the next
  // order. fetchProductsFromSheet falls back to the seed on its own when
  // Sheets is unreachable, so this stays safe.
  const catalog = await fetchProductsFromSheet();
  const priceOf = new Map(catalog.map((p) => [p.code, p.price_egp]));

  let total = 0;
  const safeItems: OrderPayload["items"] = [];
  for (const raw of body.items) {
    const code = cleanStr(raw?.code, 20);
    const price = code ? priceOf.get(code) : undefined;
    const qty = Math.floor(Number(raw?.qty));
    if (!code || price === undefined || !Number.isFinite(qty) || qty < 1 || qty > 99) {
      return NextResponse.json({ ok: false, error: "invalid_item" }, { status: 422 });
    }
    total += price * qty;
    safeItems.push({
      code,
      name: cleanStr(raw?.name, 120) || code,
      size: cleanStr(raw?.size, 20) || "",
      color: cleanStr(raw?.color, 40) || "",
      qty,
      price,
    });
  }

  // Delivery is priced on the server too (same table the checkout
  // shows), so the total stored in the Sheet and returned to the
  // customer is the final amount they pay — items + delivery.
  const freeOver = Number(process.env.NEXT_PUBLIC_FREE_DELIVERY_OVER || 2000);
  const delivery = deliveryFeeFor(governorate, total, freeOver) ?? 0;
  const subtotal = total;
  total = subtotal + delivery;

  const orderId = `LB-${Date.now().toString(36).toUpperCase()}`;
  const row = [
    orderId,
    new Date().toISOString(),
    sheetSafe(name),
    sheetSafe(mobile),
    body.whatsapp_same === false ? "FALSE" : "TRUE",
    sheetSafe(governorate),
    sheetSafe(city),
    sheetSafe(address),
    sheetSafe(notes),
    sheetSafe(JSON.stringify(safeItems)),
    total,
    "new",
  ];

  const savedToSheet = await appendOrderToSheet(row);
  // Graceful no-op success when Sheets credentials aren't configured yet:
  // the order still reaches the store through the WhatsApp confirmation.
  return NextResponse.json({ ok: true, orderId, savedToSheet, total_egp: total, subtotal_egp: subtotal, delivery_egp: delivery });
}
