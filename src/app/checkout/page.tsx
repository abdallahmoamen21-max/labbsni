"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useStore, FREE_OVER, WHATSAPP } from "@/lib/store";
import { CartLines, FreeDeliveryBar } from "@/components/CartDrawer";
import { GOVERNORATES } from "@/lib/governorates";
import { deliveryFeeFor } from "@/lib/delivery";
import { fmtPrice } from "@/lib/i18n";
import type { MyOrder, OrderPayload } from "@/lib/types";

const mobileOk = (v: string) => /^01[0-9]{9}$/.test(v.replace(/[\s-]/g, ""));

interface SavedAddress { gov: string; city: string; address: string; waSame: boolean }
const addressKey = (email: string) => `labbesni.address.${email}`;
const ordersKey = (email: string) => `labbesni.myorders.${email}`;

function loadSavedAddress(email: string): SavedAddress | null {
  try {
    const raw = localStorage.getItem(addressKey(email));
    return raw ? (JSON.parse(raw) as SavedAddress) : null;
  } catch { return null; }
}

function saveLocalOrder(email: string, order: MyOrder) {
  try {
    const raw = localStorage.getItem(ordersKey(email));
    const list = raw ? (JSON.parse(raw) as MyOrder[]) : [];
    localStorage.setItem(ordersKey(email), JSON.stringify([order, ...list].slice(0, 50)));
  } catch { /* storage unavailable */ }
}

export default function CheckoutPage() {
  const { t, lang, user, cart, productByCode, subtotal, clearCart, loadingProducts } = useStore();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [gov, setGov] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [waSame, setWaSame] = useState(true);
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [doneInfo, setDoneInfo] = useState<{ id: string; total: number; waUrl: string } | null>(null);
  const [usedSavedAddress, setUsedSavedAddress] = useState(false);

  useEffect(() => {
    if (user) {
      setName((v) => v || user.name);
      setMobile((v) => v || user.mobile);
      const saved = loadSavedAddress(user.email);
      if (saved) {
        setGov((v) => v || saved.gov);
        setCity((v) => v || saved.city);
        setAddress((v) => v || saved.address);
        setWaSame(saved.waSame);
        setUsedSavedAddress(true);
      }
    }
  }, [user]);

  const deliveryFee = gov ? deliveryFeeFor(gov, subtotal, FREE_OVER) : null;
  const grandTotal = subtotal + (deliveryFee ?? 0);

  if (done) {
    return (
      <div className="page-wrap">
        <div className="panel success-box">
          <span className="success-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M8.5 12.4l2.4 2.4 4.8-5.2" /></svg>
          </span>
          <h2>{t.orderThanks.replace("{name}", (user?.name || name).split(" ")[0])}</h2>
          {doneInfo?.id && <p className="order-id-pill" dir="ltr">{doneInfo.id}</p>}
          {doneInfo && <p style={{ margin: "6px 0 2px" }}>{t.total}: <strong>{fmtPrice(doneInfo.total, lang)}</strong></p>}
          <p className="muted" style={{ maxWidth: 430, margin: "10px auto 16px" }}>{t.waFallback}</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            {doneInfo?.waUrl && (
              <a className="btn-primary" href={doneInfo.waUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block" }}>{t.sendOnWa}</a>
            )}
            <Link href="/account" className="btn-ghost" style={{ display: "inline-block" }}>{t.orders}</Link>
          </div>
        </div>
      </div>
    );
  }

  const submit = async () => {
    setErr("");
    if (!user) return setErr(t.needAccount);
    if (cart.length === 0) return setErr(t.errCartEmpty);
    if (name.trim().length < 3) return setErr(t.errName);
    if (!mobileOk(mobile)) return setErr(t.errMobile);
    if (!gov) return setErr(t.errGov);
    if (city.trim().length < 2) return setErr(t.errCity);
    if (address.trim().length < 8) return setErr(t.errAddress);

    const items: OrderPayload["items"] = cart.flatMap((item) => {
      const p = productByCode(item.code);
      if (!p) return [];
      return [{
        code: p.code,
        name: lang === "ar" ? p.name_ar : p.name_en,
        size: item.size,
        color: item.color,
        qty: item.qty,
        price: p.price_egp,
      }];
    });
    // Never send an order with no resolved items (e.g. the catalog is
    // still loading on a slow connection): WhatsApp would carry a
    // delivery-only total with no products.
    if (loadingProducts) return setErr(t.loading);
    if (items.length === 0 || subtotal <= 0) return setErr(t.errCartEmpty);

    const payload: OrderPayload = {
      customer_name: name.trim(),
      mobile: mobile.replace(/[\s-]/g, ""),
      whatsapp_same: waSame,
      governorate: gov,
      city_area: city.trim(),
      address: address.trim(),
      notes: notes.trim(),
      items,
      total_egp: grandTotal,
      subtotal_egp: subtotal,
      delivery_egp: deliveryFee ?? 0,
    };

    setSending(true);
    let orderId = "";
    let finalTotal = grandTotal;
    let finalDelivery = deliveryFee ?? 0;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok: boolean; orderId?: string; total_egp?: number; delivery_egp?: number };
      if (data.ok) {
        orderId = data.orderId || "";
        // Trust the server's recomputed totals when it answered.
        if (typeof data.total_egp === "number") finalTotal = data.total_egp;
        if (typeof data.delivery_egp === "number") finalDelivery = data.delivery_egp;
      }
    } catch {
      // Even if the API is unreachable, the order still goes through WhatsApp.
    }
    setSending(false);

    // Remember this address for next time, and keep a copy of the
    // order in this browser so "My orders" works even offline.
    if (user) {
      try {
        localStorage.setItem(addressKey(user.email), JSON.stringify({ gov, city: payload.city_area, address: payload.address, waSame } satisfies SavedAddress));
      } catch { /* storage unavailable */ }
      saveLocalOrder(user.email, {
        id: orderId || `LB-${Date.now().toString(36).toUpperCase()}`,
        date: new Date().toISOString(),
        governorate: gov,
        total: finalTotal,
        status: "new",
        items,
      });
    }

    const lines = [
      lang === "ar" ? `طلب جديد${orderId ? ` ${orderId}` : ""}` : `New order${orderId ? ` ${orderId}` : ""}`,
      ...items.map(
        (i) => `• ${i.name} (${i.code}) — ${i.size} / ${i.color} × ${i.qty} = ${fmtPrice(i.price * i.qty, lang)}`
      ),
      `${t.subtotal}: ${fmtPrice(subtotal, lang)}`,
      `${t.deliveryFee}: ${finalDelivery === 0 ? t.freeDelivery : fmtPrice(finalDelivery, lang)}`,
      `${t.total}: ${fmtPrice(finalTotal, lang)}`,
      "",
      `${t.name}: ${payload.customer_name}`,
      `${t.mobile}: ${payload.mobile}`,
      `${t.address}: ${gov}، ${payload.city_area}، ${payload.address}`,
      ...(payload.notes ? [`${t.notes}: ${payload.notes}`] : []),
    ];
    const waUrl = `https://api.whatsapp.com/send/?phone=${WHATSAPP}&text=${encodeURIComponent(lines.join("\n"))}&type=phone_number&app_absent=0`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    setDoneInfo({ id: orderId, total: finalTotal, waUrl });
    clearCart();
    setDone(true);
  };

  const disabled = !user;

  return (
    <div className="page-wrap">
      <h1 className="page-title">{t.checkoutTitle}</h1>

      {!user && (
        <div className="notice">
          <p style={{ margin: "0 0 10px" }}>{t.needAccount}</p>
          <Link href="/account" className="btn-primary" style={{ display: "inline-block" }}>{t.goToAccount}</Link>
        </div>
      )}

      <div className="two-col">
        <div className="panel">
          <h3>{t.deliveryData}</h3>
          {usedSavedAddress && <p className="muted" style={{ marginTop: 0 }}>{t.savedAddressNote}</p>}
          <div className="field">
            <label>{t.name}</label>
            <input value={name} onChange={(e) => setName(e.target.value)} disabled={disabled} maxLength={100} autoComplete="name" />
          </div>
          <div className="field">
            <label>{t.mobile}</label>
            <input value={mobile} onChange={(e) => setMobile(e.target.value)} disabled={disabled} maxLength={15} inputMode="tel" dir="ltr" autoComplete="tel" />
          </div>
          <label className="check-row">
            <input type="checkbox" checked={waSame} onChange={(e) => setWaSame(e.target.checked)} disabled={disabled} />
            {t.whatsappSame}
          </label>
          <div className="field">
            <label>{t.governorate}</label>
            <select value={gov} onChange={(e) => setGov(e.target.value)} disabled={disabled}>
              <option value="">{t.chooseGovernorate}</option>
              {GOVERNORATES.map((g) => (
                <option key={g.en} value={lang === "ar" ? g.ar : g.en}>{lang === "ar" ? g.ar : g.en}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>{t.cityArea}</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} disabled={disabled} maxLength={300} />
          </div>
          <div className="field">
            <label>{t.address}</label>
            <textarea value={address} onChange={(e) => setAddress(e.target.value)} disabled={disabled} maxLength={300} rows={3} />
          </div>
          <div className="field">
            <label>{t.notes}</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} disabled={disabled} maxLength={500} rows={2} />
          </div>
          {err && <p className="form-err">{err}</p>}
          <button className="btn-primary w-full checkout-submit" onClick={submit} disabled={sending || loadingProducts || !user}>
            {sending || loadingProducts ? t.loading : t.confirmOrder}
          </button>
        </div>

        <div className="panel">
          <h3>{t.orderSummary}</h3>
          <FreeDeliveryBar />
          <CartLines compact />
          <p className="row-between" style={{ marginTop: 12 }}>
            <span>{t.subtotal}</span><strong>{loadingProducts ? "…" : fmtPrice(subtotal, lang)}</strong>
          </p>
          <p className="row-between muted">
            <span>{t.deliveryFee}</span>
            <span>
              {loadingProducts
                ? "…"
                : deliveryFee === null
                  ? t.deliveryChooseGov
                  : deliveryFee === 0
                    ? t.freeDelivery
                    : fmtPrice(deliveryFee, lang)}
            </span>
          </p>
          <p className="row-between">
            <span>{t.total}</span>
            <strong>
              {loadingProducts ? (
                "…"
              ) : (
                <>
                  <bdi>{fmtPrice(grandTotal, lang)}</bdi>
                  {deliveryFee === null ? <bdi>{` + ${t.deliveryFee}`}</bdi> : null}
                </>
              )}
            </strong>
          </p>
        </div>
      </div>
    </div>
  );
}
