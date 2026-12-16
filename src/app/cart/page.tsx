"use client";
import Link from "next/link";
import { useStore, FREE_OVER } from "@/lib/store";
import { CartLines, FreeDeliveryBar } from "@/components/CartDrawer";
import { fmtPrice } from "@/lib/i18n";

export default function CartPage() {
  const { t, subtotal, cart, lang, loadingProducts } = useStore();
  return (
    <div className="page-wrap">
      <h1 className="page-title">{t.cart}</h1>
      <div className="two-col">
        <div className="panel">
          <FreeDeliveryBar />
          <CartLines />
        </div>
        <div className="panel">
          <h3>{t.orderSummary}</h3>
          <p className="row-between"><span>{t.subtotal}</span><strong>{loadingProducts ? "…" : fmtPrice(subtotal, lang)}</strong></p>
          <p className="row-between muted">
            <span>{t.deliveryFee}</span>
            <span>{loadingProducts ? "…" : subtotal >= FREE_OVER ? t.freeDelivery : t.deliveryChooseGov}</span>
          </p>
          <p className="row-between"><span>{t.total}</span><strong>{loadingProducts ? "…" : <><bdi>{fmtPrice(subtotal, lang)}</bdi>{subtotal >= FREE_OVER ? null : <bdi>{` + ${t.deliveryFee}`}</bdi>}</>}</strong></p>
          <Link href="/checkout" className={`btn-primary w-full center ${cart.length === 0 ? "disabled-link" : ""}`} style={{ display: "block", textAlign: "center", marginTop: 12 }}>
            {t.checkout}
          </Link>
          <Link href="/" className="btn-ghost w-full" style={{ display: "block", textAlign: "center", marginTop: 10 }}>
            {t.allProducts}
          </Link>
        </div>
      </div>
    </div>
  );
}
