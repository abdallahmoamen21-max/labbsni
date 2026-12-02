/** Shared server-side validation helpers (used by API routes). */

export const LIMITS = {
  name: 100,
  mobile: 15,
  text: 300,
  notes: 500,
  items: 50,
} as const;

export function cleanStr(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || s.length > max) return null;
  return s;
}

export function isEgyptianMobile(v: string): boolean {
  return /^01[0-9]{9}$/.test(v.replace(/[\s-]/g, ""));
}

export function isEmail(v: string): boolean {
  return /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(v) && v.length <= 254;
}

/** Strip characters that could break out of a spreadsheet cell / formula.
 *  Prevents formula injection (=, +, -, @ at the start) in the Orders sheet. */
export function sheetSafe(v: string): string {
  const s = v.replace(/[\r\n\t]+/g, " ").trim();
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}
