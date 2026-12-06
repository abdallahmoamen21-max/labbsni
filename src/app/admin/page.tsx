"use client";
import { useEffect, useState } from "react";
import { useStore, sha256Hex } from "@/lib/store";
import type { User } from "@/lib/types";

const USERS_KEY = "labbesni.users";
function loadUsers(): User[] {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]") as User[];
  } catch {
    return [];
  }
}
function saveUsers(u: User[]) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(u));
  } catch { /* noop */ }
}
const emailOk = (v: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(v);
const mobileOk = (v: string) => /^01[0-9]{9}$/.test(v.replace(/[\s-]/g, ""));

interface OrderItemLite { code: string; qty: number; price: number }
interface OrderRow { id: string; date: string; name: string; mobile: string; governorate: string; total: number; status: string; items: OrderItemLite[] }
interface CustRow { createdAt: string; lastLogin: string; name: string; email: string; mobile: string; isAdmin: boolean; ordersCount: number; spent: number; lastOrder: { id: string; date: string; status: string } | null }
interface ProdRow { code: string; name_ar: string; name_en: string; category: string; gender: string; tier: string; price_egp: number; old_price_egp: number | null; sizes: string[]; colors: string[]; image_url: string; description_ar: string; description_en: string; cost_egp: number; stock_qty: number | null; orders_count: number; active: boolean }
interface Stats {
  admin: boolean;
  sheetsConnected: boolean;
  overview: { sales: number; goodsCost: number; profit: number; marginPct: number; followUps: number; ordersCount: number | null; customersCount: number | null; invBuy: number; invSell: number; productsCount: number };
  salesByMonth: { month: string; sales: number; profit: number; count: number }[];
  salesByCategory: { category: string; amount: number; pct: number }[];
  stockAlerts: { missingQty: number; low: { code: string; name_ar: string; name_en: string; stock_qty: number | null }[] };
  topSellers: { code: string; name_ar: string; name_en: string; units: number; revenue: number }[];
  orders: OrderRow[];
  products: ProdRow[];
  customers: CustRow[];
}

type Tab = "overview" | "orders" | "products" | "customers";

export default function AdminPage() {
  const { t, lang, user, authHash, register, loginAs, logout } = useStore();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [denied, setDenied] = useState(false);
  const [dashTab, setDashTab] = useState<Tab>("overview");
  const [pQuery, setPQuery] = useState("");
  const [pForm, setPForm] = useState<null | Record<string, string>>(null);
  const [pMsg, setPMsg] = useState("");

  const adminPost = async (payload: Record<string, unknown>): Promise<boolean> => {
    if (!user) return false;
    try {
      const r = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, passwordHash: authHash ?? undefined, ...payload }),
      });
      if (r.status === 409) { setPMsg(t.writeOffMsg); return false; }
      if (!r.ok) { setPMsg(t.genericErr); return false; }
      setPMsg(t.savedOk);
      await loadStats(user.email);
      return true;
    } catch { setPMsg(t.genericErr); return false; }
  };

  const openNewProduct = () => {
    const nums = (stats?.products || []).map((p) => parseInt(p.code.replace(/\D/g, ""), 10) || 0);
    const next = `C-${String(Math.max(0, ...nums) + 1).padStart(4, "0")}`;
    setPForm({ code: next, name_ar: "", name_en: "", category: "tops", gender: "female", tier: "standard", price_egp: "", old_price_egp: "", cost_egp: "", stock_qty: "", sizes: "S|M|L", colors: "", image_url: "", description_ar: "", description_en: "", active: "1" });
    setPMsg("");
  };

  const openEditProduct = (p: ProdRow) => {
    setPForm({
      code: p.code, name_ar: p.name_ar, name_en: p.name_en, category: p.category, gender: p.gender, tier: p.tier,
      price_egp: String(p.price_egp), old_price_egp: p.old_price_egp ? String(p.old_price_egp) : "", cost_egp: String(p.cost_egp),
      stock_qty: p.stock_qty === null ? "" : String(p.stock_qty), sizes: p.sizes.join("|"), colors: p.colors.join("|"),
      image_url: p.image_url, description_ar: p.description_ar, description_en: p.description_en, active: p.active ? "1" : "0",
    });
    setPMsg("");
  };

  const saveProductForm = async () => {
    if (!pForm) return;
    const ok = await adminPost({
      action: "upsert",
      product: {
        code: pForm.code, name_ar: pForm.name_ar, name_en: pForm.name_en, category: pForm.category, gender: pForm.gender, tier: pForm.tier,
        price_egp: Number(pForm.price_egp) || 0, old_price_egp: Number(pForm.old_price_egp) || 0, cost_egp: Number(pForm.cost_egp) || 0,
        stock_qty: pForm.stock_qty === "" ? null : Number(pForm.stock_qty), sizes: pForm.sizes, colors: pForm.colors,
        image_url: pForm.image_url, description_ar: pForm.description_ar, description_en: pForm.description_en, active: pForm.active === "1",
        orders_count: stats?.products.find((x) => x.code === pForm.code)?.orders_count || 0,
      },
    });
    if (ok) setPForm(null);
  };

  const loadStats = async (em: string) => {
    try {
      const r = await fetch("/api/admin/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: em, passwordHash: authHash ?? undefined }),
      });
      if (r.ok) { setStats((await r.json()) as Stats); setDenied(false); }
      else setDenied(true);
    } catch { setDenied(true); }
  };

  useEffect(() => {
    if (!user) { setStats(null); setDenied(false); return; }
    void loadStats(user.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const doRegister = async () => {
    setErr("");
    if (name.trim().length < 3) return setErr(t.errName);
    if (!emailOk(email)) return setErr(t.errEmail);
    if (!mobileOk(mobile)) return setErr(t.errMobile);
    if (password.length < 8) return setErr(t.errPassword);
    const users = loadUsers();
    if (users.some((u) => u.email === email.trim().toLowerCase())) return setErr(t.errEmailExists);
    const passwordHash = await sha256Hex(password);
    const u: User = { name: name.trim(), email: email.trim().toLowerCase(), mobile: mobile.replace(/[\s-]/g, ""), passwordHash, createdAt: new Date().toISOString() };
    saveUsers([...users, u]);
    register(u);
  };

  const doLogin = async () => {
    setErr("");
    if (!emailOk(email)) return setErr(t.errEmail);
    if (password.length < 8) return setErr(t.errPassword);
    const users = loadUsers();
    const found = users.find((u) => u.email === email.trim().toLowerCase());
    const hash = await sha256Hex(password);
    if (!found || found.passwordHash !== hash) return setErr(t.errBadLogin);
    const { passwordHash: _ph, ...pub } = found;
    void _ph;
    loginAs(pub, found.passwordHash);
    // Backfill: record pre-existing accounts in the Sheet on sign-in.
    fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: found.name, email: found.email, mobile: found.mobile, passwordHash: found.passwordHash }),
    }).catch(() => {});

  };

  const fmt = (n: number) => n.toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
  const fmtDate = (iso: string) => (iso ? new Date(iso).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB") : "—");
  const catName = (c: string) => (c === "tops" ? t.cat_tops : c === "bottoms" ? t.cat_bottoms : t.cat_outfits);
  const waLink = (m: string) => `https://wa.me/2${m.replace(/\D/g, "")}`;

  const card: React.CSSProperties = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "16px", flex: "1 1 150px" };
  const big: React.CSSProperties = { fontSize: "1.55rem", fontWeight: 600, lineHeight: 1.2 };
  const lbl: React.CSSProperties = { color: "var(--muted)", fontWeight: 700, fontSize: "0.9rem" };
  const th: React.CSSProperties = { textAlign: "start", padding: "9px 8px", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" };
  const td: React.CSSProperties = { padding: "9px 8px", borderBottom: "1px solid var(--border)", verticalAlign: "top" };
  const barWrap: React.CSSProperties = { background: "var(--surface-2)", borderRadius: 999, height: 12, overflow: "hidden", flex: 1 };
  const barFill: React.CSSProperties = { background: "var(--accent)", height: "100%", borderRadius: 999 };

  if (!user) {
    return (
      <div className="page-wrap">
        <h1 className="page-title">{t.adminTitle}</h1>
        <div className="panel" style={{ maxWidth: 520, margin: "0 auto" }}>
          <h3 style={{ marginTop: 0 }}>{t.adminOnly}</h3>
          <p>{t.adminGate}</p>
          <div className="tabs">
            <button className={`tab-btn${tab === "login" ? " active" : ""}`} onClick={() => setTab("login")}>{t.loginTab}</button>
            <button className={`tab-btn${tab === "register" ? " active" : ""}`} onClick={() => setTab("register")}>{t.registerTab}</button>
          </div>
          {tab === "register" && (
            <div className="field">
              <label>{t.name}</label>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
            </div>
          )}
          <div className="field">
            <label>{t.email}</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" maxLength={254} />
          </div>
          {tab === "register" && (
            <div className="field">
              <label>{t.mobile}</label>
              <input value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="01xxxxxxxxx" dir="ltr" maxLength={15} />
            </div>
          )}
          <div className="field">
            <label>{t.password}</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" maxLength={72} />
            {tab === "register" && <small className="muted">{t.passwordHint}</small>}
          </div>
          {err && <p className="form-err">{err}</p>}
          <button className="btn-primary w-full" onClick={tab === "register" ? doRegister : doLogin}>
            {tab === "register" ? t.registerBtn : t.loginBtn}
          </button>
        </div>
      </div>
    );
  }

  if (denied) {
    return (
      <div className="page-wrap">
        <h1 className="page-title">{t.adminTitle}</h1>
        <div className="panel" style={{ maxWidth: 520, margin: "0 auto" }}>
          <p className="form-err">{t.adminNo}</p>
          <p className="summary-line">{t.email}<span dir="ltr">{user.email}</span></p>
          <button className="btn-ghost" onClick={logout}>{t.logout}</button>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="page-wrap">
        <h1 className="page-title">{t.adminTitle}</h1>
        <p style={{ textAlign: "center" }}>{t.loading}</p>
      </div>
    );
  }

  const o = stats.overview;
  const maxMonth = Math.max(1, ...stats.salesByMonth.map((m) => m.sales));

  const dashTabs: { key: Tab; label: string; badge?: number | null }[] = [
    { key: "overview", label: t.tabOverview },
    { key: "orders", label: t.tabOrders, badge: o.ordersCount },
    { key: "products", label: t.tabProducts },
    { key: "customers", label: t.tabCustomers, badge: o.customersCount },
  ];

  return (
    <div className="page-wrap" style={{ maxWidth: 1080 }}>
      <h1 className="page-title">{t.adminTitle}</h1>
      <div className="tabs" style={{ justifyContent: "center", flexWrap: "wrap" }}>
        {dashTabs.map((d) => (
          <button key={d.key} className={`tab-btn${dashTab === d.key ? " active" : ""}`} onClick={() => setDashTab(d.key)}>
            {d.label}
            {d.badge !== undefined && d.badge !== null && <span className="cart-badge" style={{ position: "static", marginInlineStart: 6 }}>{fmt(d.badge)}</span>}
          </button>
        ))}
      </div>

      {!stats.sheetsConnected && <p className="form-err" style={{ maxWidth: 880, margin: "14px auto" }}>{t.dashSheetsOff}</p>}
      {stats.sheetsConnected && <p className="notice" style={{ maxWidth: 880, margin: "14px auto" }}>{t.dashSheetsOn}</p>}

      {dashTab === "overview" && (
        <div style={{ maxWidth: 980, margin: "0 auto" }}>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <div style={card}><div style={lbl}>{t.mSales}</div><div style={big}>{fmt(o.sales)} {t.egp}</div></div>
            <div style={card}><div style={lbl}>{t.mProfit}</div><div style={big}>{fmt(o.profit)} {t.egp}</div></div>
            <div style={card}><div style={lbl}>{t.mMargin}</div><div style={big}>{fmt(o.marginPct)}%</div></div>
            <div style={card}><div style={lbl}>{t.mFollow}</div><div style={big}>{fmt(o.followUps)}</div></div>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
            <div style={card}><div style={lbl}>{t.mGoodsCost}</div><div style={big}>{fmt(o.goodsCost)} {t.egp}</div></div>
            <div style={card}><div style={lbl}>{t.mCustomers}</div><div style={big}>{o.customersCount === null ? "—" : fmt(o.customersCount)}</div></div>
            <div style={card}><div style={lbl}>{t.mInvBuy}</div><div style={big}>{fmt(o.invBuy)} {t.egp}</div></div>
            <div style={card}><div style={lbl}>{t.mInvSell}</div><div style={big}>{fmt(o.invSell)} {t.egp}</div></div>
          </div>

          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 18 }}>
            <div className="panel" style={{ flex: "1 1 420px" }}>
              <h3 style={{ marginTop: 0 }}>{t.secMonth}</h3>
              {stats.salesByMonth.length === 0 && <p className="muted">{t.dashNoOrders}</p>}
              {stats.salesByMonth.map((m) => (
                <div key={m.month} style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                    <span dir="ltr">{m.month}</span>
                    <span>{fmt(m.sales)} {t.egp} · {t.mProfit} {fmt(m.profit)} · {fmt(m.count)} {t.ordersWord}</span>
                  </div>
                  <div style={barWrap}><div style={{ ...barFill, width: `${Math.round((m.sales / maxMonth) * 100)}%` }} /></div>
                </div>
              ))}
              <h3>{t.secCat}</h3>
              {stats.salesByCategory.map((c) => (
                <div key={c.category} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <span style={{ minWidth: 92, fontWeight: 700 }}>{catName(c.category)}</span>
                  <div style={barWrap}><div style={{ ...barFill, width: `${c.pct}%` }} /></div>
                  <span style={{ whiteSpace: "nowrap" }}>{fmt(c.amount)} {t.egp} ({fmt(c.pct)}%)</span>
                </div>
              ))}
            </div>
            <div style={{ flex: "1 1 320px", display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="panel">
                <h3 style={{ marginTop: 0 }}>{t.secStock}</h3>
                {stats.stockAlerts.missingQty > 0 && (
                  <p className="form-err">{fmt(stats.stockAlerts.missingQty)} {lang === "ar" ? "منتج من غير كمية متسجلة. اكتب الكمية عشان تتابع اللي ناقص." : "products have no quantity recorded. Add quantities to track what is missing."}</p>
                )}
                {stats.stockAlerts.low.map((p) => (
                  <p key={p.code} className="summary-line">{lang === "ar" ? p.name_ar : p.name_en} — {p.code}<span>{fmt(p.stock_qty || 0)}</span></p>
                ))}
                {stats.stockAlerts.missingQty === 0 && stats.stockAlerts.low.length === 0 && <p style={{ color: "var(--accent)" }}>{t.stockOk}</p>}
              </div>
              <div className="panel">
                <h3 style={{ marginTop: 0 }}>{t.secTop}</h3>
                {stats.topSellers.length === 0 && <p className="muted">{t.dashNoOrders}</p>}
                {stats.topSellers.map((p) => (
                  <p key={p.code} className="summary-line">
                    {lang === "ar" ? p.name_ar : p.name_en} — {p.code}
                    <span>{fmt(p.units)} · {fmt(p.revenue)} {t.egp}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {dashTab === "orders" && (
        <div className="panel" style={{ maxWidth: 980, margin: "0 auto" }}>
          {stats.orders.length === 0 ? <p className="muted">{t.dashNoOrders}</p> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.95rem" }}>
                <thead><tr>{[t.colDate, t.colName, t.colMobile, t.colGov, t.colItems, t.colTotal, t.colStatus].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {stats.orders.map((ord) => (
                    <tr key={ord.id}>
                      <td style={td}>{fmtDate(ord.date)}<br /><span className="muted" dir="ltr">{ord.id}</span></td>
                      <td style={td}>{ord.name}</td>
                      <td style={td} dir="ltr">{ord.mobile}</td>
                      <td style={td}>{ord.governorate}</td>
                      <td style={td}>{fmt(ord.items.reduce((s, i) => s + i.qty, 0))}</td>
                      <td style={td}>{fmt(ord.total)} {t.egp}</td>
                      <td style={td}>{ord.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {dashTab === "products" && (
        <div style={{ maxWidth: 980, margin: "0 auto" }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
            <input
              value={pQuery}
              onChange={(e) => setPQuery(e.target.value)}
              placeholder={t.searchProductsPh}
              style={{ flex: "1 1 240px", padding: "11px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
            />
            <strong>{t.addProductsTitle}</strong>
            <button className="btn-primary" onClick={openNewProduct}>{t.addProduct}</button>
          </div>
          {pMsg && <p className={pMsg === t.savedOk ? "notice" : "form-err"}>{pMsg}</p>}

          {pForm && (
            <div className="panel" style={{ marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10 }}>
                {([
                  ["code", t.colCode, "ltr"], ["name_ar", t.nameAr, "rtl"], ["name_en", t.nameEn, "ltr"],
                  ["price_egp", t.colPrice, "ltr"], ["old_price_egp", t.oldPrice, "ltr"], ["cost_egp", t.colCost, "ltr"],
                  ["stock_qty", t.colStock, "ltr"], ["sizes", t.sizesLbl, "ltr"], ["colors", t.colorsLbl, "rtl"],
                  ["image_url", t.imageLbl, "ltr"], ["description_ar", t.descAr, "rtl"], ["description_en", t.descEn, "ltr"],
                ] as [string, string, string][]).map(([k, label, dir]) => (
                  <div className="field" key={k} style={{ margin: 0 }}>
                    <label>{label}</label>
                    <input value={pForm[k]} dir={dir as "ltr" | "rtl"} onChange={(e) => setPForm({ ...pForm, [k]: e.target.value })} maxLength={600} />
                  </div>
                ))}
                <div className="field" style={{ margin: 0 }}>
                  <label>{t.colCat}</label>
                  <select value={pForm.category} onChange={(e) => setPForm({ ...pForm, category: e.target.value })}>
                    <option value="tops">{t.cat_tops}</option>
                    <option value="bottoms">{t.cat_bottoms}</option>
                    <option value="outfits">{t.cat_outfits}</option>
                  </select>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label>{t.genderWord}</label>
                  <select value={pForm.gender} onChange={(e) => setPForm({ ...pForm, gender: e.target.value })}>
                    <option value="female">{t.filterFemale}</option>
                    <option value="male">{t.filterMale}</option>
                    <option value="unisex">{t.filterUnisex}</option>
                  </select>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label>{t.premium}</label>
                  <select value={pForm.tier} onChange={(e) => setPForm({ ...pForm, tier: e.target.value })}>
                    <option value="standard">Standard</option>
                    <option value="premium">Premium</option>
                  </select>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label>{t.visibleWord}</label>
                  <select value={pForm.active} onChange={(e) => setPForm({ ...pForm, active: e.target.value })}>
                    <option value="1">✓</option>
                    <option value="0">✕</option>
                  </select>
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                <button className="btn-primary" onClick={saveProductForm}>{t.saveBtn}</button>
                <button className="btn-ghost" onClick={() => setPForm(null)}>{t.cancelBtn}</button>
              </div>
            </div>
          )}

          <div className="panel">
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.95rem" }}>
                <thead><tr>{[t.colCode, t.colProduct, t.colCat, t.colCost, t.colPrice, t.marginWord, t.colStock, t.visibleWord, ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {stats.products
                    .filter((p) => !pQuery || p.code.toLowerCase().includes(pQuery.toLowerCase()) || p.name_ar.includes(pQuery) || p.name_en.toLowerCase().includes(pQuery.toLowerCase()))
                    .map((p) => {
                      const margin = p.price_egp - p.cost_egp;
                      const marginPct = p.price_egp > 0 ? Math.round((margin / p.price_egp) * 100) : 0;
                      return (
                        <tr key={p.code}>
                          <td style={td}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              {p.image_url && <img src={`${p.image_url}${p.image_url.includes("?") ? "&" : "?"}auto=format&fit=crop&w=80&q=60`} alt="" loading="lazy" style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 8 }} />}
                              <span dir="ltr" style={{ fontWeight: 600 }}>{p.code}</span>
                            </div>
                          </td>
                          <td style={td}>
                            <strong>{p.name_ar}</strong>
                            <br /><span className="muted">{p.name_en}</span>
                          </td>
                          <td style={td}>{catName(p.category)}<br /><span className="muted">{p.gender === "female" ? t.filterFemale : p.gender === "male" ? t.filterMale : t.filterUnisex}{p.tier === "premium" ? " · Premium" : ""}</span></td>
                          <td style={td}>{fmt(p.cost_egp)} {t.egp}</td>
                          <td style={td}>{fmt(p.price_egp)} {t.egp}</td>
                          <td style={td}>{fmt(margin)} {t.egp}<br /><span className="muted">{fmt(marginPct)}%</span></td>
                          <td style={td}>
                            <input
                              type="number"
                              min={0}
                              defaultValue={p.stock_qty === null ? "" : p.stock_qty}
                              key={`${p.code}-${p.stock_qty}`}
                              placeholder="—"
                              style={{ width: 74, padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                              onBlur={(e) => {
                                const v = e.target.value === "" ? null : Number(e.target.value);
                                if (v !== p.stock_qty) void adminPost({ action: "setStock", code: p.code, stock: v });
                              }}
                            />
                          </td>
                          <td style={td}>
                            <input
                              type="checkbox"
                              checked={p.active}
                              onChange={(e) => void adminPost({ action: "setActive", code: p.code, active: e.target.checked })}
                            />
                          </td>
                          <td style={{ ...td, whiteSpace: "nowrap" }}>
                            <button className="btn-ghost" style={{ padding: "4px 12px" }} onClick={() => openEditProduct(p)}>{t.editBtn}</button>{" "}
                            <button className="btn-ghost" style={{ padding: "4px 12px", color: "#e5484d" }} onClick={() => { if (window.confirm(t.deleteConfirm)) void adminPost({ action: "delete", code: p.code }); }}>{t.deleteBtn}</button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {dashTab === "customers" && (
        <div className="panel" style={{ maxWidth: 980, margin: "0 auto" }}>
          {stats.customers.length === 0 ? <p className="muted">{t.dashNoOrders}</p> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.95rem" }}>
                <thead><tr>{[t.colName, t.colJoined, t.tabOrders, t.colSpent, t.colLastOrder].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {stats.customers.map((c) => (
                    <tr key={c.email}>
                      <td style={td}>
                        <strong>{c.name}</strong>
                        {c.isAdmin && <span style={{ background: "var(--accent-2)", color: "#fff", borderRadius: 999, padding: "1px 8px", fontSize: "0.75rem", marginInlineStart: 6 }}>admin</span>}
                        <br /><span className="muted" dir="ltr">{c.email}</span>
                        <br /><span className="muted" dir="ltr">{c.mobile}</span>
                        <br /><a href={waLink(c.mobile)} target="_blank" rel="noreferrer" className="btn-ghost" style={{ display: "inline-block", marginTop: 6, padding: "3px 12px" }}>{t.waBtn}</a>
                      </td>
                      <td style={td}>{fmtDate(c.createdAt)}{c.lastLogin ? <><br /><span className="muted">{t.lastLogin}: {fmtDate(c.lastLogin)}</span></> : null}</td>
                      <td style={td}>{fmt(c.ordersCount)}</td>
                      <td style={td}>{fmt(c.spent)} {t.egp}</td>
                      <td style={td}>{c.lastOrder ? <><span dir="ltr">{c.lastOrder.id}</span><br /><span className="muted">{fmtDate(c.lastOrder.date)} · {c.lastOrder.status}</span></> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
