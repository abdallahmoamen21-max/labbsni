"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { CartItem, Product, User } from "./types";
import { DICT, type Dict, type Lang } from "./i18n";

export const FREE_OVER = Number(process.env.NEXT_PUBLIC_FREE_DELIVERY_OVER || 2000);
export const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "201040496513";

interface StoreCtx {
  lang: Lang;
  t: Dict;
  toggleLang: () => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  products: Product[];
  loadingProducts: boolean;
  cart: CartItem[];
  cartCount: number;
  subtotal: number;
  addToCart: (code: string, size: string, color: string, qty: number) => void;
  updateQty: (code: string, size: string, color: string, delta: number) => void;
  removeItem: (code: string, size: string, color: string) => void;
  clearCart: () => void;
  productByCode: (code: string) => Product | undefined;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  upsell: Product | null;
  setUpsell: (p: Product | null) => void;
  user: Omit<User, "passwordHash"> | null;
  /** The signed-in account's own password hash (already stored in this
   *  browser's localStorage user record). Sent to the admin API routes so
   *  the server can verify admin access against the Customers sheet —
   *  an email alone is not proof. */
  authHash: string | null;
  isAdmin: boolean;
  register: (u: User) => void;
  loginAs: (u: Omit<User, "passwordHash">, passwordHash?: string) => void;
  logout: () => void;
  openProduct: Product | null;
  setOpenProduct: (p: Product | null) => void;
}

const Ctx = createContext<StoreCtx | null>(null);

export function useStore(): StoreCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside provider");
  return v;
}

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>("ar");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [upsell, setUpsell] = useState<Product | null>(null);
  const [user, setUser] = useState<Omit<User, "passwordHash"> | null>(null);
  const [authHash, setAuthHash] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [openProduct, setOpenProductState] = useState<Product | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---- hydrate persisted prefs ----
  useEffect(() => {
    const l = load<Lang>("labbesni.lang", "ar");
    const th = load<"light" | "dark">("labbesni.theme", "light");
    setLang(l);
    setTheme(th);
    setCart(load<CartItem[]>("labbesni.cart", []));
    const session = load<{ email: string } | null>("labbesni.session", null);
    if (session) {
      const users = load<User[]>("labbesni.users", []);
      const found = users.find((u) => u.email === session.email);
      if (found) {
        const { passwordHash, ...pub } = found;
        setAuthHash(passwordHash);
        setUser(pub);
      }
    }
  }, []);

  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    let live = true;
    fetch("/api/admin/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, passwordHash: authHash ?? undefined }),
    })
      .then((r) => r.json())
      .then((d: { admin?: boolean }) => { if (live) setIsAdmin(Boolean(d.admin)); })
      .catch(() => { if (live) setIsAdmin(false); });
    return () => { live = false; };
  }, [user, authHash]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    save("labbesni.lang", lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    save("labbesni.theme", theme);
  }, [theme]);

  useEffect(() => {
    save("labbesni.cart", cart);
  }, [cart]);

  // ---- products (API route → Sheets or seed fallback) ----
  useEffect(() => {
    let alive = true;
    fetch("/api/products")
      .then((r) => r.json())
      .then((d: { products: Product[] }) => {
        if (alive) setProducts(Array.isArray(d.products) ? d.products : []);
      })
      .catch(() => alive && setProducts([]))
      .finally(() => alive && setLoadingProducts(false));
    return () => {
      alive = false;
    };
  }, []);

  const productByCode = useCallback(
    (code: string) => products.find((p) => p.code === code),
    [products]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const addToCart = useCallback((code: string, size: string, color: string, qty: number) => {
    setCart((prev) => {
      const i = prev.findIndex((x) => x.code === code && x.size === size && x.color === color);
      if (i >= 0) {
        const next = [...prev];
        next[i] = { ...next[i], qty: Math.min(next[i].qty + qty, 99) };
        return next;
      }
      return [...prev, { code, size, color, qty }];
    });
  }, []);

  const updateQty = useCallback((code: string, size: string, color: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((x) =>
          x.code === code && x.size === size && x.color === color
            ? { ...x, qty: Math.max(0, Math.min(99, x.qty + delta)) }
            : x
        )
        .filter((x) => x.qty > 0)
    );
  }, []);

  const removeItem = useCallback((code: string, size: string, color: string) => {
    setCart((prev) => prev.filter((x) => !(x.code === code && x.size === size && x.color === color)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const setOpenProduct = useCallback((p: Product | null) => {
    setOpenProductState(p);
    if (typeof window !== "undefined") {
      const url = p ? `#${p.code}` : window.location.pathname + window.location.search;
      window.history.replaceState(null, "", url);
    }
  }, []);

  // open product from hash on first load (e.g. shared link #C-0003)
  useEffect(() => {
    if (!products.length || typeof window === "undefined") return;
    const code = window.location.hash.replace("#", "");
    if (/^C-\d{4}$/.test(code)) {
      const p = products.find((x) => x.code === code);
      if (p) setOpenProductState(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products.length]);

  const value = useMemo<StoreCtx>(() => {
    const subtotal = cart.reduce((sum, item) => {
      const p = products.find((x) => x.code === item.code);
      return sum + (p ? p.price_egp * item.qty : 0);
    }, 0);
    return {
      lang,
      t: DICT[lang],
      toggleLang: () => setLang((l) => (l === "ar" ? "en" : "ar")),
      theme,
      toggleTheme: () => setTheme((th) => (th === "light" ? "dark" : "light")),
      products,
      loadingProducts,
      cart,
      cartCount: cart.reduce((s, x) => s + x.qty, 0),
      subtotal,
      addToCart,
      updateQty,
      removeItem,
      clearCart,
      productByCode,
      cartOpen,
      setCartOpen,
      toast,
      showToast,
      upsell,
      setUpsell,
      user,
      authHash,
      isAdmin,
      register: (u: User) => {
        const users = load<User[]>("labbesni.users", []);
        save("labbesni.users", [...users, u]);
        save("labbesni.session", { email: u.email });
        setAuthHash(u.passwordHash);
        // Record the customer in the Sheets database (admin dashboard).
        fetch("/api/customers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: u.name, email: u.email, mobile: u.mobile, passwordHash: u.passwordHash }),
        }).catch(() => {});
        const { passwordHash: _ph, ...pub } = u;
        void _ph;
        setUser(pub);
      },
      loginAs: (u, passwordHash) => {
        save("labbesni.session", { email: u.email });
        setAuthHash(passwordHash ?? null);
        setUser(u);
      },
      logout: () => {
        try {
          localStorage.removeItem("labbesni.session");
        } catch {
          /* noop */
        }
        setAuthHash(null);
        setUser(null);
      },
      openProduct,
      setOpenProduct,
    };
  }, [lang, theme, products, loadingProducts, cart, cartOpen, toast, upsell, user, authHash, isAdmin, openProduct, addToCart, updateQty, removeItem, clearCart, productByCode, showToast, setOpenProduct]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
