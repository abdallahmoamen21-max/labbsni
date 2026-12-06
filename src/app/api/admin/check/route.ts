import { NextResponse } from "next/server";
import { verifyAdminAccess } from "@/lib/sheets";
import { rateLimit, clientKey } from "@/lib/ratelimit";
import { cleanStr, isEmail } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admin check (mirrors LORA's shape): the browser sends an email — and,
 * when signed in, the account's password hash — and the server answers
 * only true/false. The ADMIN_EMAILS list never leaves the server. When a
 * password hash is on file for the admin email, an email alone no longer
 * earns a "true": the hash must match too, so this endpoint cannot be
 * used as an oracle to confirm the admin's address. The data/write
 * routes (/api/admin/stats, /api/admin/products) enforce the same rule.
 */
export async function POST(req: Request) {
  if (!rateLimit(`admin:${clientKey(req)}`, 5, 60_000)) {
    return NextResponse.json({ admin: false, error: "rate_limited" }, { status: 429 });
  }
  let body: { email?: unknown; passwordHash?: unknown };
  try {
    body = (await req.json()) as { email?: unknown; passwordHash?: unknown };
  } catch {
    return NextResponse.json({ admin: false, error: "bad_json" }, { status: 400 });
  }
  const email = cleanStr(body.email, 254);
  if (!email || !isEmail(email)) {
    return NextResponse.json({ admin: false, error: "invalid_email" }, { status: 422 });
  }
  return NextResponse.json({ admin: await verifyAdminAccess(email, body.passwordHash) });
}
