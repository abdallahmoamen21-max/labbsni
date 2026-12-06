import { NextResponse } from "next/server";
import {
  isAdminEmail,
  verifyAdminAccess,
  sheetsConfigured,
  fetchProductsFromSheet,
  fetchOrdersFromSheet,
  fetchCustomersFromSheet,
} from "@/lib/sheets";
import { rateLimit, clientKey } from "@/lib/ratelimit";
import { cleanStr, isEmail } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admin dashboard data (mirrors LORA's لوحة التحكم): overview aggregates,
 * orders, products & inventory, customers. Server-gated by ADMIN_EMAILS —
 * nothing is returned to a non-admin email. Numbers come from the Google
 * Sheets database when connected; until then orders/customers are
 * reported as not-connected so the dashboard stays honest.
 */
export async function POST(req: Request) {
  if (!rateLimit(`adminstats:${clientKey(req)}`, 10, 60_000)) {
    return NextResponse.json({ admin: false, error: "rate_limited" }, { status: 429 });
  }
  let body: { email?: unknown; passwordHash?: unknown };
  try {
    body = (await req.json()) as { email?: unknown; passwordHash?: unknown };
  } catch {
    return NextResponse.json({ admin: false, error: "bad_json" }, { status: 400 });
  }
  const email = cleanStr(body.email, 254);
  // Email membership alone is NOT sufficient — when the admin account has
  // a password hash on file, the caller must present it (see
  // verifyAdminAccess in lib/sheets). Knowing the admin's email address
  // must never be enough to read customer/order data.
  if (!email || !isEmail(email) || !(await verifyAdminAccess(email, body.passwordHash))) {
    return NextResponse.json({ admin: false }, { status: 403 });
  }

  const connected = sheetsConfigured();
  const products = await fetchProductsFromSheet(true);
  const orders = connected ? await fetchOrdersFromSheet() : [];
  const customers = connected ? await fetchCustomersFromSheet() : [];

  const byCode = new Map(products.map((p) => [p.code, p]));
  const sales = orders.reduce((s, o) => s + o.total, 0);
  let goodsCost = 0;
  const byMonth = new Map<string, { sales: number; cost: number; count: number }>();
  const byCat = new Map<string, number>();
  const soldBy = new Map<string, { units: number; revenue: number }>();
  for (const o of orders) {
    const month = (o.date || "").slice(0, 7) || "—";
    const m = byMonth.get(month) || { sales: 0, cost: 0, count: 0 };
    m.sales += o.total;
    m.count += 1;
    for (const it of o.items) {
      const p = byCode.get(it.code);
      const c = (p?.cost_egp || 0) * it.qty;
      goodsCost += c;
      m.cost += c;
      if (p) byCat.set(p.category, (byCat.get(p.category) || 0) + it.price * it.qty);
      const sb = soldBy.get(it.code) || { units: 0, revenue: 0 };
      sb.units += it.qty;
      sb.revenue += it.price * it.qty;
      soldBy.set(it.code, sb);
    }
    byMonth.set(month, m);
  }
  const profit = sales - goodsCost;

  const custStats = customers.map((c) => {
    const mine = orders.filter((o) => o.mobile === c.mobile);
    const last = mine.length ? mine[mine.length - 1] : null;
    return {
      ...c,
      isAdmin: isAdminEmail(c.email),
      ordersCount: mine.length,
      spent: mine.reduce((s, o) => s + o.total, 0),
      lastOrder: last ? { id: last.id, date: last.date, status: last.status } : null,
    };
  });

  return NextResponse.json({
    admin: true,
    sheetsConnected: connected,
    overview: {
      sales,
      goodsCost,
      profit,
      marginPct: sales > 0 ? Math.round((profit / sales) * 100) : 0,
      followUps: orders.filter((o) => o.status === "new").length,
      ordersCount: connected ? orders.length : null,
      customersCount: connected ? customers.length : null,
      invBuy: products.reduce((s, p) => s + p.cost_egp * (p.stock_qty || 0), 0),
      invSell: products.reduce((s, p) => s + p.price_egp * (p.stock_qty || 0), 0),
      productsCount: products.length,
    },
    salesByMonth: Array.from(byMonth.entries())
      .map(([month, v]) => ({ month, sales: v.sales, profit: v.sales - v.cost, count: v.count }))
      .sort((a, b) => (a.month < b.month ? 1 : -1)),
    salesByCategory: Array.from(byCat.entries()).map(([category, amount]) => ({
      category,
      amount,
      pct: sales > 0 ? Math.round((amount / sales) * 100) : 0,
    })),
    stockAlerts: {
      missingQty: products.filter((p) => p.stock_qty === null).length,
      low: products
        .filter((p) => p.stock_qty !== null && p.stock_qty <= 3)
        .map((p) => ({ code: p.code, name_ar: p.name_ar, name_en: p.name_en, stock_qty: p.stock_qty })),
    },
    topSellers: Array.from(soldBy.entries())
      .map(([code, v]) => ({
        code,
        name_ar: byCode.get(code)?.name_ar || code,
        name_en: byCode.get(code)?.name_en || code,
        units: v.units,
        revenue: v.revenue,
      }))
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 5),
    orders: [...orders].reverse(),
    products: products.map((p) => ({
      code: p.code,
      name_ar: p.name_ar,
      name_en: p.name_en,
      category: p.category,
      gender: p.gender,
      tier: p.tier,
      price_egp: p.price_egp,
      old_price_egp: p.old_price_egp,
      sizes: p.sizes,
      colors: p.colors,
      image_url: p.image_url,
      description_ar: p.description_ar,
      description_en: p.description_en,
      cost_egp: p.cost_egp,
      stock_qty: p.stock_qty,
      orders_count: p.orders_count,
      active: p.active,
    })),
    customers: custStats,
    whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "",
    freeDeliveryOver: Number(process.env.NEXT_PUBLIC_FREE_DELIVERY_OVER || 2000),
  });
}
