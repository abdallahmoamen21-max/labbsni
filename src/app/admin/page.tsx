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
interface CustRow { createdAt: string; name: string; email: string; mobile: string; isAdmin: boolean; ordersCount: number; spent: number; lastOrder: { id: string; date: string; status: string } | null }
interface ProdRow { code: string; name_ar: string; name_en: string; category: string; tier: string; price_egp: number; cost_egp: number; stock_qty: number | null; orders_count: number }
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
  const { t, lang, user, register, loginAs, logout } = useStore();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [denied, setDenied] = useState(false);
  const [dashTab, setDashTab] = useState<Tab>("overview");

  useEffect(() => {
    if (!user) { setStats(null); setDenied(false); return; }
    let live = true;
    fetch("/api/admin/stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email }),
    })
      .then(async (r) => {
        if (!live) return;
        if (r.ok) { setStats((await r.json()) as Stats); setDenied(false); }
        else setDenied(true);
      })
      .catch(() => { if (live) setDenied(true); });
    return () => { live = false; };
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
    loginAs(pub);
  };

  const fmt = (n: number) => n.toLocaleString(lang === "ar" ? "ar-EG" : "en-US");
  const fmtDate = (iso: string) => (iso ? new Date(iso).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB") : "—");
  const catName = (c: string) => (c === "tops" ? t.cat_tops : c === "bottoms" ? t.cat_bottoms : t.cat_outfits);
  const waLink = (m: string) => `https://wa.me/2${m.replace(/\D/g, "")}`;

  const card: React.CSSProperties = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "18px 16px", flex: "1 1 180px" };
  const big: React.CSSProperties = { fontSize: "1.55rem", fontWeight: 900, lineHeight: 1.2 };
  const lbl: React.CSSProperties = { color: "var(--muted)", fontWeight: 700, fontSize: "0.9rem" };
  const th: React.CSSProperties = { textAlign: "start", padding: "9px 8px", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" };
  const td: React.CSSProperties = { padding: "9px 8px", borderBottom: "1px solid var(--border)", verticalAlign: "top" };
  const barWrap: React.CSSProperties = { background: "var(--surface-2)", borderRadius: 999, height: 12, overflow: "hidden", flex: 1 };
  const barFill: React.CSSProperties = { background: "var(--accent-grad)", height: "100%", borderRadius: 999 };

  if (!user) {
    return (
      <div className="page-wrap">
        <h1 className="page-title">🔐 {t.adminTitle}</h1>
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
        <h1 className="page-title">🔐 {t.adminTitle}</h1>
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
        <h1 className="page-title">🔐 {t.adminTitle}</h1>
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
      <h1 className="page-title">🔐 {t.adminTitle}</h1>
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
        <div className="panel" style={{ maxWidth: 980, margin: "0 auto" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.95rem" }}>
              <thead><tr>{[t.colCode, t.colProduct, t.colPrice, t.colCost, t.colStock, t.tabOrders].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {stats.products.map((p) => (
                  <tr key={p.code}>
                    <td style={td} dir="ltr">{p.code}</td>
                    <td style={td}>{lang === "ar" ? p.name_ar : p.name_en} <span className="muted">· {catName(p.category)}{p.tier === "premium" ? " · Premium" : ""}</span></td>
                    <td style={td}>{fmt(p.price_egp)}</td>
                    <td style={td}>{fmt(p.cost_egp)}</td>
                    <td style={td}>{p.stock_qty === null ? "—" : fmt(p.stock_qty)}</td>
                    <td style={td}>{fmt(p.orders_count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                      <td style={td}>{fmtDate(c.createdAt)}</td>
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
