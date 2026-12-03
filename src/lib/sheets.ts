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

export function sheetsConfigured(): boolean {
  return Boolean(SHEETS_ID && SA_EMAIL && SA_KEY);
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

function rowToProduct(r: string[]): Product | null {
  const [code, name_ar, name_en, category, gender, tier, price, old, sizes, colors, img, dAr, dEn, orders, active, cost, stock] = r;
  if (!code || !name_ar) return null;
  if ((active || "TRUE").toUpperCase() !== "TRUE") return null;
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
    active: true,
    cost_egp: Number(cost) || 0,
    stock_qty: stock === undefined || stock === "" ? null : Number(stock),
  };
}

export async function fetchProductsFromSheet(): Promise<Product[]> {
  if (!sheetsConfigured()) return SEED_PRODUCTS;
  if (productsCache && Date.now() - productsCache.at < PRODUCTS_TTL) return productsCache.items;
  try {
    const token = await getAccessToken();
    const range = encodeURIComponent("Products!A2:Q500");
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${SHEETS_ID}/values/${range}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) throw new Error("sheet read failed");
    const data = (await res.json()) as { values?: string[][] };
    const items = (data.values || []).map(rowToProduct).filter((p): p is Product => p !== null);
    if (items.length === 0) return SEED_PRODUCTS;
    productsCache = { at: Date.now(), items };
    return items;
  } catch {
    return SEED_PRODUCTS; // graceful fallback — store never goes down
  }
}

/** Append one row to the Orders tab. Returns true if it was written,
 *  false when Sheets is not configured (order still succeeds via WhatsApp). */
export async function appendOrderToSheet(row: (string | number)[]): Promise<boolean> {
  if (!sheetsConfigured()) return false;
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
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error("sheet read failed");
  const data = (await res.json()) as { values?: string[][] };
  return data.values || [];
}

export interface OrderItemLite {
  code: string;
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
    const rows = await fetchSheetValues("Orders!A2:L1000");
    return rows
      .filter((r) => r[0])
      .map((r) => {
        let items: OrderItemLite[] = [];
        try {
          const parsed = JSON.parse(r[9] || "[]") as { code?: string; qty?: number; price?: number }[];
          if (Array.isArray(parsed)) {
            items = parsed.map((i) => ({ code: String(i.code || ""), qty: Number(i.qty) || 0, price: Number(i.price) || 0 }));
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
}

/** Customers tab: [customer_id, created_at, name, email, mobile,
 *  password_hash, orders_count] — the hash is NEVER returned. */
export async function fetchCustomersFromSheet(): Promise<CustomerRow[]> {
  if (!sheetsConfigured()) return [];
  try {
    const rows = await fetchSheetValues("Customers!A2:G1000");
    return rows
      .filter((r) => r[0])
      .map((r) => ({ createdAt: r[1] || "", name: r[2] || "", email: r[3] || "", mobile: r[4] || "" }));
  } catch {
    return [];
  }
}

/** Append a newly registered customer. No-op (false) when not configured. */
export async function appendCustomerToSheet(row: (string | number)[]): Promise<boolean> {
  if (!sheetsConfigured()) return false;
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

/** Server-side admin check — the ADMIN_EMAILS list itself never leaves the server. */
export function isAdminEmail(email: string): boolean {
  const list = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}
