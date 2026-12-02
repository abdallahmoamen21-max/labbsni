"use client";
import { useState } from "react";
import { useStore } from "@/lib/store";

export default function AdminPage() {
  const { t } = useStore();
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<null | boolean>(null);
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { admin: boolean };
      setResult(Boolean(data.admin));
    } catch {
      setResult(false);
    }
    setChecking(false);
  };

  return (
    <div className="page-wrap">
      <h1 className="page-title">🔐 {t.adminTitle}</h1>
      <div className="panel" style={{ maxWidth: 520, margin: "0 auto" }}>
        <p>{t.adminGate}</p>
        <div className="field">
          <label>{t.email}</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.adminEmailPh} dir="ltr" maxLength={254} />
        </div>
        <button className="btn-primary w-full" onClick={check} disabled={checking || !email}>
          {checking ? t.loading : t.adminCheck}
        </button>
        {result === true && <p className="notice" style={{ marginTop: 14 }}>✅ {t.adminOk}</p>}
        {result === false && <p className="form-err" style={{ marginTop: 14 }}>{t.adminNo}</p>}
      </div>
    </div>
  );
}
