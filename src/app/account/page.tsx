"use client";
import { useState } from "react";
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
  } catch {
    /* noop */
  }
}

const emailOk = (v: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(v);
const mobileOk = (v: string) => /^01[0-9]{9}$/.test(v.replace(/[\s-]/g, ""));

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
          <p className="muted">{t.orders}: —</p>
          <button className="btn-ghost" onClick={logout}>{t.logout}</button>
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
