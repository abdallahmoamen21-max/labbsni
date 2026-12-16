import { NextResponse } from "next/server";
import { fetchOrdersFromSheet, verifyCustomerAccess } from "@/lib/sheets";
import { rateLimit, clientKey } from "@/lib/ratelimit";
import { cleanStr } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The signed-in customer's own orders, matched by the mobile on file
 * for their account. Requires the account's password hash (verified
 * server-side against the Customers tab) — never an email or phone
 * number alone, so nobody can enumerate another customer's orders.
 */
export async function POST(req: Request) {
  if (!rateLimit(`myorders:${clientKey(req)}`, 20, 60_000)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }
  let body: { email?: unknown; passwordHash?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }
  const email = cleanStr(body.email, 254);
  if (!email) return NextResponse.json({ ok: false, error: "invalid" }, { status: 422 });

  const mobile = await verifyCustomerAccess(email, body.passwordHash);
  if (!mobile) {
    // Not verified (or Sheets not reachable): the account page falls
    // back to orders saved in this browser at checkout time.
    return NextResponse.json({ ok: true, verified: false, orders: [] });
  }

  const norm = (v: string) => v.replace(/[\s-]/g, "");
  const orders = (await fetchOrdersFromSheet())
    .filter((o) => norm(o.mobile) === norm(mobile))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 50)
    .map((o) => ({
      id: o.id,
      date: o.date,
      governorate: o.governorate,
      total: o.total,
      status: o.status,
      items: o.items,
    }));
  return NextResponse.json({ ok: true, verified: true, orders });
}
