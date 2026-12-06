import { NextResponse } from "next/server";
import {
  verifyAdminAccess,
  sheetsConfigured,
  upsertProductInSheet,
  setProductStockInSheet,
  setProductActiveInSheet,
  deleteProductFromSheet,
} from "@/lib/sheets";
import { rateLimit, clientKey } from "@/lib/ratelimit";
import { cleanStr, isEmail, sheetSafe } from "@/lib/validation";
import type { Product } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admin product management (mirrors LORA's المنتجات والمخزن): create/edit,
 * delete, inline stock and visibility. Server-gated by ADMIN_EMAILS.
 * Writes go to the Google Sheets Products tab; when the Sheets
 * connection is not configured the route answers 409 so the UI can
 * explain that product editing activates with the connection.
 */
export async function POST(req: Request) {
  if (!rateLimit(`adminprod:${clientKey(req)}`, 30, 60_000)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }
  const email = cleanStr(body.email, 254) || "";
  // Same rule as the stats route: email membership alone is not proof —
  // the admin account's password hash (on file in the Customers tab) must
  // be presented and match before any product write is accepted.
  if (!isEmail(email) || !(await verifyAdminAccess(email, body.passwordHash))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  if (!sheetsConfigured()) {
    return NextResponse.json({ ok: false, error: "sheets_not_connected" }, { status: 409 });
  }

  const action = cleanStr(body.action, 20) || "";
  const code = (cleanStr(body.code, 40) || "").toUpperCase();

  if (action === "setStock") {
    const raw = body.stock;
    const qty = raw === null || raw === "" ? null : Math.max(0, Math.floor(Number(raw) || 0));
    const ok = code ? await setProductStockInSheet(code, qty) : false;
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  }
  if (action === "setActive") {
    const ok = code ? await setProductActiveInSheet(code, body.active === true) : false;
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  }
  if (action === "delete") {
    const ok = code ? await deleteProductFromSheet(code) : false;
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  }
  if (action === "upsert") {
    const p = (body.product || {}) as Record<string, unknown>;
    const strList = (v: unknown) =>
      (cleanStr(v, 300) || "").split(/[|,،]/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
    const num = (v: unknown, min = 0) => Math.max(min, Math.floor(Number(v) || 0));
    const product: Product = {
      code: (cleanStr(p.code, 40) || "").toUpperCase(),
      name_ar: sheetSafe(cleanStr(p.name_ar, 160) || ""),
      name_en: sheetSafe(cleanStr(p.name_en, 160) || ""),
      category: (["tops", "bottoms", "outfits"].includes(String(p.category)) ? p.category : "tops") as Product["category"],
      gender: (["female", "male", "unisex"].includes(String(p.gender)) ? p.gender : "unisex") as Product["gender"],
      tier: p.tier === "premium" ? "premium" : "standard",
      price_egp: num(p.price_egp),
      old_price_egp: Number(p.old_price_egp) > 0 ? num(p.old_price_egp) : null,
      sizes: strList(p.sizes),
      colors: strList(p.colors),
      image_url: cleanStr(p.image_url, 600) || "",
      description_ar: sheetSafe(cleanStr(p.description_ar, 600) || ""),
      description_en: sheetSafe(cleanStr(p.description_en, 600) || ""),
      orders_count: num(p.orders_count),
      active: p.active !== false,
      cost_egp: num(p.cost_egp),
      stock_qty: p.stock_qty === null || p.stock_qty === "" ? null : num(p.stock_qty),
    };
    if (!product.code || !product.name_ar || product.price_egp <= 0) {
      return NextResponse.json({ ok: false, error: "invalid_product" }, { status: 422 });
    }
    const ok = await upsertProductInSheet(product);
    return NextResponse.json({ ok }, { status: ok ? 200 : 500 });
  }
  return NextResponse.json({ ok: false, error: "unknown_action" }, { status: 400 });
}
