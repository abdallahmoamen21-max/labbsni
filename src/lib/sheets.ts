import crypto from "node:crypto";
import type { Product } from "./types";
import { SEED_PRODUCTS } from "./products-seed";

/**
 * Server-side Google Sheets access.
 *
 * Credentials come ONLY from environment variables:
 *   GOOGLE_SHEETS_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY
 * If any is missing (or the API fails) the site transparently falls back
 * to the bundled seed data / no-op order logging, so nothing ever breaks
 * and no credential is ever shipped to the browser.
 */

const SHEETS_ID = process.env.GOOGLE_SHEETS_ID || "";
const SA_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "";
const SA_KEY = (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n");

/** Apps Script bridge (alternative connection): a Web App deployed by the
 *  store owner inside the Sheet itself. Used when SHEETS_BRIDGE_URL and
 *  SHEETS_BRIDGE_SECRET are set — no Google Cloud service account needed. */
const BRIDGE_URL = process.env.SHEETS_BRIDGE_URL || "";
const BRIDGE_SECRET = process.env.SHEETS_BRIDGE_SECRET || "";

export function bridgeConfigured(): boolean {
  return Boolean(BRIDGE_URL && BRIDGE_SECRET);
}

export function sheetsConfigured(): boolean {
  return Boolean((SHEETS_ID && SA_EMAIL && SA_KEY) || bridgeConfigured());
}

async function bridgeCall<T>(action: string, payload?: unknown): Promise<T | null> {
  if (!bridgeConfigured()) return null;
  try {
    const res = await fetch(BRIDGE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: BRIDGE_SECRET, action, payload }),
      redirect: "follow",
      // The bridge redirects (POST -> GET on googleusercontent); without
      // no-store the platform data cache can pin a stale sheet snapshot.
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; data?: T };
    return data && data.ok ? (data.data as T) : null;
  } catch {
    return null;
  }
}

async function bridgeAction(action: string, payload?: unknown): Promise<boolean> {
  if (!bridgeConfigured()) return false;
  try {
    const res = await fetch(BRIDGE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: BRIDGE_SECRET, action, payload }),
      redirect: "follow",
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data && data.ok);
  } catch {
    return false;
  }
}

let tokenCache: { token: string; exp: number } | null = null;

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

async function getAccessToken(): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.exp - 30_000) return tokenCache.token;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(
    JSON.stringify({
      iss: SA_EMAIL,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(SA_KEY).toString("base64url");
  const jwt = `${header}.${claim}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!res.ok) throw new Error("token exchange failed");
  const data = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

let productsCache: { at: number; items: Product[] } | null = null;
const PRODUCTS_TTL = 60_000;

/** Column R: per-colour photos as "colour=url|colour=url" (optional). */
function parseColorImages(raw: string | undefined): Record<string, string> | undefined {
  if (!raw) return undefined;
  const out: Record<string, string> = {};
  for (const part of raw.split("|")) {
    const i = part.indexOf("=");
    if (i <= 0) continue;
    const color = part.slice(0, i).trim();
    const url = part.slice(i + 1).trim();
    if (color && /^https?:\/\//.test(url)) out[color] = url;
  }
  return Object.keys(out).length ? out : undefined;
}

function rowToProduct(r: string[], includeInactive = false): Product | null {
  const [code, name_ar, name_en, category, gender, tier, price, old, sizes, colors, img, dAr, dEn, orders, active, cost, stock, colorImgs] = r;
  if (!code || !name_ar) return null;
  const isActive = (active || "TRUE").toUpperCase() === "TRUE";
  if (!isActive && !includeInactive) return null;
  return {
    code,
    name_ar,
    name_en: name_en || name_ar,
    category: (["tops", "bottoms", "outfits"].includes(category) ? category : "tops") as Product["category"],
    gender: (["female", "male", "unisex"].includes(gender) ? gender : "unisex") as Product["gender"],
    tier: tier === "premium" ? "premium" : "standard",
    price_egp: Number(price) || 0,
    old_price_egp: Number(old) > 0 ? Number(old) : null,
    sizes: (sizes || "").split("|").map((s) => s.trim()).filter(Boolean),
    colors: (colors || "").split("|").map((s) => s.trim()).filter(Boolean),
    image_url: img || "",
    description_ar: dAr || "",
    description_en: dEn || "",
    orders_count: Number(orders) || 0,
    active: isActive,
    cost_egp: Number(cost) || 0,
    stock_qty: stock === undefined || stock === "" ? null : Number(stock),
    color_images: parseColorImages(colorImgs),
  };
}

export async function fetchProductsFromSheet(includeInactive = false): Promise<Product[]> {
  if (!sheetsConfigured()) return includeInactive ? SEED_PRODUCTS : SEED_PRODUCTS.filter((p) => p.active);
  if (bridgeConfigured()) {
    if (!includeInactive && productsCache && Date.now() - productsCache.at < PRODUCTS_TTL) return productsCache.items;
    const rows = await bridgeCall<string[][]>("getProducts");
    if (rows) {
      const items = rows.map((r) => rowToProduct(r, includeInactive)).filter((p): p is Product => p !== null);
      if (items.length > 0) {
        if (!includeInactive) productsCache = { at: Date.now(), items };
        return items;
      }
    }
    if (!includeInactive && productsCache) return productsCache.items;
    return includeInactive ? SEED_PRODUCTS : SEED_PRODUCTS.filter((p) => p.active);
  }
  if (!includeInactive && productsCache && Date.now() - productsCache.at < PRODUCTS_TTL) return productsCache.items;
  try {
    const token = await getAccessToken();
    const range = encodeURIComponent("Products!A2:R500");
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${SHEETS_ID}/values/${range}`,
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
    );
    if (!res.ok) throw new Error("sheet read failed");
    const data = (await res.json()) as { values?: string[][] };
    const items = (data.values || []).map((r) => rowToProduct(r, includeInactive)).filter((p): p is Product => p !== null);
    if (items.length === 0) return includeInactive ? SEED_PRODUCTS : SEED_PRODUCTS.filter((p) => p.active);
    if (!includeInactive) productsCache = { at: Date.now(), items };
    return items;
  } catch {
    return includeInactive ? SEED_PRODUCTS : SEED_PRODUCTS.filter((p) => p.active); // graceful fallback — store never goes down
  }
}

/** Append one row to the Orders tab. Returns true if it was written,
 *  false when Sheets is not configured (order still succeeds via WhatsApp). */
export async function appendOrderToSheet(row: (string | number)[]): Promise<boolean> {
  if (!sheetsConfigured()) return false;
  if (bridgeConfigured()) return bridgeAction("appendOrder", { row });
  try {
    const token = await getAccessToken();
    const range = encodeURIComponent("Orders!A:L");
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${SHEETS_ID}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ values: [row] }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchSheetValues(range: string): Promise<string[][]> {
  if (!sheetsConfigured()) return [];
  const token = await getAccessToken();
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${SHEETS_ID}/values/${encodeURIComponent(range)}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  if (!res.ok) throw new Error("sheet read failed");
  const data = (await res.json()) as { values?: string[][] };
  return data.values || [];
}

export interface OrderItemLite {
  code: string;
  name: string;
  size: string;
  color: string;
  qty: number;
  price: number;
}

export interface OrderRow {
  id: string;
  date: string;
  name: string;
  mobile: string;
  governorate: string;
  total: number;
  status: string;
  items: OrderItemLite[];
}

/** Orders tab rows: [id, date, name, mobile, whatsapp_same, governorate,
 *  city, address, notes, items_json, total_egp, status]. Empty when the
 *  Sheets connection is not configured. */
export async function fetchOrdersFromSheet(): Promise<OrderRow[]> {
  if (!sheetsConfigured()) return [];
  try {
    const rows = bridgeConfigured()
      ? (await bridgeCall<string[][]>("getOrders")) || []
      : await fetchSheetValues("Orders!A2:L1000");
    return rows
      .filter((r) => r[0])
      .map((r) => {
        let items: OrderItemLite[] = [];
        try {
          const parsed = JSON.parse(r[9] || "[]") as { code?: string; name?: string; size?: string; color?: string; qty?: number; price?: number }[];
          if (Array.isArray(parsed)) {
            items = parsed.map((i) => ({
              code: String(i.code || ""),
              name: String(i.name || i.code || ""),
              size: String(i.size || ""),
              color: String(i.color || ""),
              qty: Number(i.qty) || 0,
              price: Number(i.price) || 0,
            }));
          }
        } catch { /* keep empty */ }
        return {
          id: r[0] || "",
          date: r[1] || "",
          name: r[2] || "",
          mobile: r[3] || "",
          governorate: r[5] || "",
          total: Number(r[10]) || 0,
          status: r[11] || "",
          items,
        };
      });
  } catch {
    return [];
  }
}

/** Customers tab row count (header excluded). 0 when not configured. */
export async function fetchCustomersCount(): Promise<number> {
  if (!sheetsConfigured()) return 0;
  if (bridgeConfigured()) return (await fetchCustomersFromSheet()).length;
  try {
    const rows = await fetchSheetValues("Customers!A2:A1000");
    return rows.filter((r) => r[0]).length;
  } catch {
    return 0;
  }
}

export interface CustomerRow {
  createdAt: string;
  name: string;
  email: string;
  mobile: string;
  lastLogin: string;
}

/** Customers tab: [id, email, name, phone, pass_hash, created_at,
 *  last_login] — the hash is NEVER returned. */
export async function fetchCustomersFromSheet(): Promise<CustomerRow[]> {
  if (!sheetsConfigured()) return [];
  try {
    const rows = bridgeConfigured()
      ? (await bridgeCall<string[][]>("getCustomers")) || []
      : await fetchSheetValues("Customers!A2:G1000");
    return rows
      .filter((r) => r[0])
      .map((r) => ({ email: r[1] || "", name: r[2] || "", mobile: r[3] || "", createdAt: r[5] || "", lastLogin: r[6] || "" }));
  } catch {
    return [];
  }
}

/** Append a newly registered customer. No-op (false) when not configured. */
export async function appendCustomerToSheet(row: (string | number)[]): Promise<boolean> {
  if (!sheetsConfigured()) return false;
  if (bridgeConfigured()) return bridgeAction("appendCustomer", { row });
  try {
    const token = await getAccessToken();
    const range = encodeURIComponent("Customers!A:G");
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${SHEETS_ID}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ values: [row] }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

/* ---------- Admin product writes (Products tab A:R) ---------- */

function productToRow(p: Product): (string | number)[] {
  return [
    p.code, p.name_ar, p.name_en, p.category, p.gender, p.tier,
    p.price_egp, p.old_price_egp ?? "", p.sizes.join("|"), p.colors.join("|"),
    p.image_url, p.description_ar, p.description_en, p.orders_count,
    p.active ? "TRUE" : "FALSE", p.cost_egp, p.stock_qty ?? "",
    p.color_images ? Object.entries(p.color_images).map(([c, u]) => `${c}=${u}`).join("|") : "",
  ];
}

async function putSheetValues(range: string, values: (string | number)[][]): Promise<boolean> {
  const token = await getAccessToken();
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${SHEETS_ID}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
    {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ values }),
    }
  );
  return res.ok;
}

/** Raw Products rows (A2:R) — used by admin writes to locate a product. */
async function fetchRawProductRows(): Promise<string[][]> {
  return fetchSheetValues("Products!A2:R1000");
}

/** Create or fully update a product row, matched by code. */
export async function upsertProductInSheet(p: Product): Promise<boolean> {
  if (!sheetsConfigured()) return false;
  if (bridgeConfigured()) {
    const ok = await bridgeAction("upsertProduct", { row: productToRow(p) });
    if (ok) productsCache = null;
    return ok;
  }
  try {
    const rows = await fetchRawProductRows();
    const idx = rows.findIndex((r) => r[0] === p.code);
    if (idx >= 0) { const ok = await putSheetValues(`Products!A${idx + 2}:R${idx + 2}`, [productToRow(p)]); if (ok) productsCache = null; return ok; }
    const token = await getAccessToken();
    const range = encodeURIComponent("Products!A:R");
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${SHEETS_ID}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ values: [productToRow(p)] }),
      }
    );
    if (res.ok) productsCache = null;
    return res.ok;
  } catch {
    return false;
  }
}

/** Update only the stock quantity (column Q) of one product. */
export async function setProductStockInSheet(code: string, qty: number | null): Promise<boolean> {
  if (!sheetsConfigured()) return false;
  if (bridgeConfigured()) {
    const ok = await bridgeAction("setStock", { code, qty });
    if (ok) productsCache = null;
    return ok;
  }
  try {
    const rows = await fetchRawProductRows();
    const idx = rows.findIndex((r) => r[0] === code);
    if (idx < 0) return false;
    const ok = await putSheetValues(`Products!Q${idx + 2}`, [[qty === null ? "" : qty]]); if (ok) productsCache = null; return ok;
  } catch {
    return false;
  }
}

/** Update only the visibility flag (column O) of one product. */
export async function setProductActiveInSheet(code: string, active: boolean): Promise<boolean> {
  if (!sheetsConfigured()) return false;
  if (bridgeConfigured()) {
    const ok = await bridgeAction("setActive", { code, active });
    if (ok) productsCache = null;
    return ok;
  }
  try {
    const rows = await fetchRawProductRows();
    const idx = rows.findIndex((r) => r[0] === code);
    if (idx < 0) return false;
    const ok = await putSheetValues(`Products!O${idx + 2}`, [[active ? "TRUE" : "FALSE"]]); if (ok) productsCache = null; return ok;
  } catch {
    return false;
  }
}

/** Delete a product by rewriting the data range without its row. */
export async function deleteProductFromSheet(code: string): Promise<boolean> {
  if (!sheetsConfigured()) return false;
  if (bridgeConfigured()) {
    const ok = await bridgeAction("deleteProduct", { code });
    if (ok) productsCache = null;
    return ok;
  }
  try {
    const rows = await fetchRawProductRows();
    const kept = rows.filter((r) => r[0] && r[0] !== code);
    if (kept.length === rows.filter((r) => r[0]).length) return false;
    const ok = await putSheetValues(`Products!A2:R${kept.length + 1}`, kept);
    if (!ok) return false;
    // clear the now-duplicated trailing row
    await putSheetValues(`Products!A${kept.length + 2}:R${kept.length + 2}`, [Array(18).fill("")]);
    productsCache = null;
    return true;
  } catch {
    return false;
  }
}

/** Server-side admin check — the ADMIN_EMAILS list itself never leaves the server. */
export function isAdminEmail(email: string): boolean {
  const list = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

/** The stored SHA-256 password hash for a customer email (Customers tab
 *  column E), or null when no account row / hash is on file. Server-only:
 *  fetchCustomersFromSheet deliberately never exposes this. */
export async function fetchCustomerPasswordHash(email: string): Promise<string | null> {
  if (!sheetsConfigured()) return null;
  try {
    const rows = bridgeConfigured()
      ? (await bridgeCall<string[][]>("getCustomers")) || []
      : await fetchSheetValues("Customers!A2:G1000");
    const target = email.trim().toLowerCase();
    const row = rows.find((r) => (r[1] || "").trim().toLowerCase() === target);
    const hash = (row?.[4] || "").trim().toLowerCase();
    return /^[a-f0-9]{64}$/.test(hash) ? hash : null;
  } catch {
    return null;
  }
}

/**
 * Full admin verification for the data/write API routes. The email must be
 * in ADMIN_EMAILS AND — when a password hash is on file for it in the
 * Customers tab (the normal case) — the caller must present that exact
 * hash, proving knowledge of the admin account's password. An email alone
 * is never enough here: /api/admin/check is a public membership oracle by
 * design (it only drives UI hints), so data and writes must not trust it.
 * The email-only path remains solely for an admin email that has not
 * registered an account yet, so the owner can never lock himself out
 * before first registration.
 */
export async function verifyAdminAccess(email: string, passwordHash: unknown): Promise<boolean> {
  if (!isAdminEmail(email)) return false;
  const stored = await fetchCustomerPasswordHash(email);
  if (!stored) return true; // no account on file yet — email gate only (see note above)
  if (typeof passwordHash !== "string" || !/^[a-f0-9]{64}$/.test(passwordHash)) return false;
  const a = Buffer.from(stored);
  const b = Buffer.from(passwordHash.toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Customer self-service verification (e.g. "My orders"): the caller must
 * present the exact password hash on file for that email in the Customers
 * tab. Unlike the admin path there is NO email-only fallback — an email
 * or a phone number alone never unlocks someone's orders.
 * Returns the customer's mobile on file (orders are matched by mobile),
 * or null when verification fails / no account is on file.
 */
export async function verifyCustomerAccess(email: string, passwordHash: unknown): Promise<string | null> {
  if (typeof passwordHash !== "string" || !/^[a-f0-9]{64}$/.test(passwordHash)) return null;
  const stored = await fetchCustomerPasswordHash(email);
  if (!stored) return null;
  const a = Buffer.from(stored);
  const b = Buffer.from(passwordHash.toLowerCase());
  if (!(a.length === b.length && crypto.timingSafeEqual(a, b))) return null;
  const customers = await fetchCustomersFromSheet();
  const me = customers.find((c) => c.email.trim().toLowerCase() === email.trim().toLowerCase());
  return me?.mobile || null;
}

/** Updates the last_login column for an existing customer (bridge only). */
export async function touchCustomerLogin(email: string, atIso: string): Promise<boolean> {
  if (bridgeConfigured()) {
    const res = await bridgeCall<{ ok: boolean }>("touchLogin", { email, at: atIso });
    return !!res?.ok;
  }
  return false;
}
