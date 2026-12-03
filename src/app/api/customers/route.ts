import { NextResponse } from "next/server";
import { appendCustomerToSheet, fetchCustomersFromSheet, sheetsConfigured, touchCustomerLogin } from "@/lib/sheets";
import { rateLimit, clientKey } from "@/lib/ratelimit";
import { cleanStr, isEmail, sheetSafe } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Records a newly registered customer in the Sheets database (Customers
 * tab) so the admin dashboard can list customers like LORA's. Only the
 * SHA-256 password hash is accepted — never a plain password. Graceful
 * no-op when Sheets is not configured yet.
 */
export async function POST(req: Request) {
  if (!rateLimit(`customers:${clientKey(req)}`, 10, 60_000)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }
  let body: { name?: unknown; email?: unknown; mobile?: unknown; passwordHash?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }
  const name = cleanStr(body.name, 120) || "";
  const email = (cleanStr(body.email, 254) || "").toLowerCase();
  const mobile = cleanStr(body.mobile, 20) || "";
  const hash = cleanStr(body.passwordHash, 64) || "";
  if (!name || !isEmail(email) || !/^\d{8,15}$/.test(mobile.replace(/\D/g, "")) || !/^[a-f0-9]{64}$/.test(hash)) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 422 });
  }
  // Dedupe: an account that already exists in the Sheet (e.g. created
  // before the Sheets link was activated, now signing in again) is not
  // written twice — this call doubles as a backfill sync on login.
  if (sheetsConfigured()) {
    const existing = await fetchCustomersFromSheet();
    if (existing.some((c) => c.email.toLowerCase() === email)) {
      // Existing account signing in: refresh its last_login in the Sheet.
      await touchCustomerLogin(email, new Date().toISOString());
      return NextResponse.json({ ok: true, saved: false, exists: true });
    }
  }
  // Customers tab columns: id, email, name, phone, pass_hash, created_at, last_login
  const nowIso = new Date().toISOString();
  const saved = await appendCustomerToSheet([
    `CU-${Date.now().toString(36).toUpperCase()}`,
    sheetSafe(email),
    sheetSafe(name),
    sheetSafe(mobile),
    hash,
    nowIso,
    nowIso,
  ]);
  return NextResponse.json({ ok: true, saved });
}
