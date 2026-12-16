"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useStore, sha256Hex } from "@/lib/store";
import { fmtPrice } from "@/lib/i18n";
import type { MyOrder, User } from "@/lib/types";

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
  } catch {
    /* noop */
  }
}

const emailOk = (v: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(v);
const mobileOk = (v: string) => /^01[0-9]{9}$/.test(v.replace(/[\s-]/g, ""));

function loadLocalOrders(email: string): MyOrder[] {
  try {
    const raw = localStorage.getItem(`labbesni.myorders.${email}`);
    return raw ? (JSON.parse(raw) as MyOrder[]) : [];
  } catch {
    return [];
  }
}

function MyOrders() {
  const { t, lang, user, authHash } = useStore();
  const [orders, setOrders] = useState<MyOrder[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let live = true;
    const local = loadLocalOrders(user.email);
    fetch("/api/my-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, passwordHash: authHash ?? undefined }),
    })
      .then((r) => r.json())
      .then((d: { orders?: MyOrder[] }) => {
        if (!live) return;
        const server = Array.isArray(d.orders) ? d.orders : [];
        // Server (Sheet) is the source of truth; local copies fill in
        // orders placed from this browser that the server didn't return.
        const seen = new Set(server.map((o) => o.id));
        const merged = [...server, ...local.filter((o) => !seen.has(o.id))].sort((a, b) => (a.date < b.date ? 1 : -1));
        setOrders(merged);
      })
      .catch(() => { if (live) setOrders(local); });
    return () => { live = false; };
  }, [user, authHash]);

  if (orders === null) return <p className="muted">{t.ordersLoading}</p>;
  if (orders.length === 0) {
    return (
      <>
        <p className="muted">{t.noOrdersYet}</p>
        <Link href="/" className="btn-primary" style={{ display: "inline-block", marginTop: 8 }}>{t.allProducts}</Link>
      </>
    );
  }
  return (
    <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
      {orders.map((o) => (
        <div key={o.id} className="panel" style={{ padding: 16 }}>
          <p className="row-between" style={{ margin: 0 }}>
            <strong dir="ltr">{o.id}</strong>
            <span className="muted">{new Date(o.date).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB")}</span>
          </p>
          {o.items.map((i, k) => (
            <p key={k} className="summary-line">
              <span>{i.name} — {i.size} / {i.color} × {i.qty}</span>
              <span>{fmtPrice(i.price * i.qty, lang)}</span>
            </p>
          ))}
          <p className="row-between" style={{ margin: "8px 0 0" }}>
            <span className="muted">{o.status === "new" ? t.orderStatusNew : o.status} · {o.governorate}</span>
            <strong>{t.total}: {fmtPrice(o.total, lang)}</strong>
          </p>
        </div>
      ))}
    </div>
  );
}

export default function AccountPage() {
  const { t, user, register, loginAs, logout } = useStore();
  const [tab, setTab] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  if (user) {
    return (
      <div className="page-wrap">
        <h1 className="page-title">{t.account}</h1>
        <div className="panel" style={{ maxWidth: 520 }}>
          <h3>{t.welcome}، {user.name}</h3>
          <p className="summary-line">{t.email}<span dir="ltr">{user.email}</span></p>
          <p className="summary-line">{t.mobile}<span dir="ltr">{user.mobile}</span></p>
          <button className="btn-ghost" onClick={logout} style={{ marginTop: 12 }}>{t.logout}</button>
        </div>
        <h2 className="section-title" style={{ marginTop: 28 }}>{t.orders}</h2>
        <div style={{ maxWidth: 640 }}>
          <MyOrders />
        </div>
      </div>
    );
  }

  const doRegister = async () => {
    setErr("");
    if (name.trim().length < 3) return setErr(t.errName);
    if (!emailOk(email)) return setErr(t.errEmail);
    if (!mobileOk(mobile)) return setErr(t.errMobile);
    if (password.length < 8) return setErr(t.errPassword);
    const users = loadUsers();
    if (users.some((u) => u.email === email.trim().toLowerCase())) return setErr(t.errEmailExists);
    // DEMO AUTH (v1): password stored ONLY as a SHA-256 hash in localStorage.
    // Replace with a real server-side auth provider before scale — see README.
    const passwordHash = await sha256Hex(password);
    const u: User = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.replace(/[\s-]/g, ""),
      passwordHash,
      createdAt: new Date().toISOString(),
    };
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

  return (
    <div className="page-wrap">
      <h1 className="page-title">{t.account}</h1>
      <div className="panel" style={{ maxWidth: 520, margin: "0 auto" }}>
        <div className="tabs">
          <button className={`tab-btn${tab === "register" ? " active" : ""}`} onClick={() => setTab("register")}>{t.registerTab}</button>
          <button className={`tab-btn${tab === "login" ? " active" : ""}`} onClick={() => setTab("login")}>{t.loginTab}</button>
        </div>

        {tab === "register" && (
          <div className="field">
            <label>{t.name}</label>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} />
          </div>
        )}
        <div className="field">
          <label>{t.email}</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} dir="ltr" />
        </div>
        {tab === "register" && (
          <div className="field">
            <label>{t.mobile}</label>
            <input value={mobile} onChange={(e) => setMobile(e.target.value)} autoComplete="tel" inputMode="tel" maxLength={15} dir="ltr" />
          </div>
        )}
        <div className="field">
          <label>{t.password}</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={tab === "register" ? "new-password" : "current-password"} maxLength={128} dir="ltr" />
          <small className="muted">{t.passwordHint}</small>
        </div>

        {err && <p className="form-err">{err}</p>}
        <button className="btn-primary w-full" onClick={tab === "register" ? doRegister : doLogin}>
          {tab === "register" ? t.registerBtn : t.loginBtn}
        </button>
      </div>
    </div>
  );
}
