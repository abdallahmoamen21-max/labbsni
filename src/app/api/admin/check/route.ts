import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/sheets";
import { rateLimit, clientKey } from "@/lib/ratelimit";
import { cleanStr, isEmail } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admin gate stub (mirrors LORA): the browser sends an email, the server
 * answers only true/false. The ADMIN_EMAILS list never leaves the server.
 * NOTE: this verifies list membership only — production admin access must
 * sit behind real authentication (see README → Security).
 */
export async function POST(req: Request) {
  if (!rateLimit(`admin:${clientKey(req)}`, 5, 60_000)) {
    return NextResponse.json({ admin: false, error: "rate_limited" }, { status: 429 });
  }
  let body: { email?: unknown };
  try {
    body = (await req.json()) as { email?: unknown };
  } catch {
    return NextResponse.json({ admin: false, error: "bad_json" }, { status: 400 });
  }
  const email = cleanStr(body.email, 254);
  if (!email || !isEmail(email)) {
    return NextResponse.json({ admin: false, error: "invalid_email" }, { status: 422 });
  }
  return NextResponse.json({ admin: isAdminEmail(email) });
}
