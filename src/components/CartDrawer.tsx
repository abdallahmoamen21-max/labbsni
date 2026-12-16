"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FREE_OVER, useStore } from "@/lib/store";
import { fmtPrice } from "@/lib/i18n";

export function FreeDeliveryBar() {
  const { subtotal, loadingProducts, t, lang } = useStore();
  const pct = Math.min(100, Math.round((subtotal / FREE_OVER) * 100));
  const remaining = FREE_OVER - subtotal;
  return (
    <div className="free-bar-wrap">
      <p className="free-bar-text">
        {loadingProducts ? (
          <>{t.loading}</>
        ) : remaining > 0 ? (
          <>{t.remainingFree} <strong>{fmtPrice(remaining, lang)}</strong> {t.forFreeDelivery}</>
        ) : (
          <>{t.gotFreeDelivery}</>
        )}
      </p>
      <div className="free-bar"><span style={{ transform: `scaleX(${pct / 100})` }} /></div>
    </div>
  );
}

export function CartLines({ compact = false }: { compact?: boolean }) {
  const { cart, productByCode, updateQty, removeItem, t, lang } = useStore();
  if (cart.length === 0) return <p className="empty-note">{t.cartEmpty}</p>;
  return (
    <ul className={`cart-lines${compact ? " compact" : ""}`}>
      {cart.map((item) => {
        const p = productByCode(item.code);
        if (!p) return null;
        const name = lang === "ar" ? p.name_ar : p.name_en;
        return (
          <li key={`${item.code}-${item.size}-${item.color}`} className="cart-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${p.image_url}?auto=format&fit=crop&w=160&q=60`} alt={name} />
            <div className="cart-line-info">
              <strong>{name}</strong>
              <span>{item.code} · {t.size}: {item.size} · {item.color}</span>
              <span>{fmtPrice(p.price_egp, lang)}</span>
            </div>
            <div className="qty-row small">
              <button onClick={() => updateQty(item.code, item.size, item.color, -1)} aria-label="-">−</button>
              <span>{item.qty}</span>
              <button onClick={() => updateQty(item.code, item.size, item.color, 1)} aria-label="+">+</button>
            </div>
            <button className="remove-btn" onClick={() => removeItem(item.code, item.size, item.color)}>{t.remove}</button>
          </li>
        );
      })}
    </ul>
  );
}

export default function CartDrawer() {
  const { cartOpen, setCartOpen, t, subtotal, cart, lang } = useStore();
  const router = useRouter();
  if (!cartOpen) return null;
  return (
    <div className="drawer-backdrop" onClick={() => setCartOpen(false)}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label={t.cart}>
        <div className="drawer-head">
          <h3>{t.cart}</h3>
          <button className="modal-close static" onClick={() => setCartOpen(false)} aria-label={t.close}>✕</button>
        </div>
        <FreeDeliveryBar />
        <CartLines compact />
        <div className="drawer-foot">
          <p className="row-between"><span>{t.subtotal}</span><strong>{fmtPrice(subtotal, lang)}</strong></p>
          <p className="row-between muted"><span>{t.deliveryFee}</span><span>{subtotal >= FREE_OVER ? t.freeDelivery : t.deliveryChooseGov}</span></p>
          <button
            className="btn-primary w-full"
            disabled={cart.length === 0}
            onClick={() => { setCartOpen(false); router.push("/checkout"); }}
          >{t.checkout}</button>
          <Link href="/cart" className="btn-ghost w-full center" onClick={() => setCartOpen(false)}>{t.viewCart}</Link>
        </div>
      </aside>
    </div>
  );
}

export function UpsellPopup() {
  const { upsell, setUpsell, t, lang, setOpenProduct, setCartOpen, subtotal } = useStore();
  const router = useRouter();
  if (!upsell) return null;
  const name = lang === "ar" ? upsell.name_ar : upsell.name_en;
  return (
    <div className="modal-backdrop" onClick={() => setUpsell(null)}>
      <div className="upsell-card" onClick={(e) => e.stopPropagation()}>
        <h3>{t.completeOrder}</h3>
        <p className="muted">{t.upsellSub}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${upsell.image_url}?auto=format&fit=crop&w=600&q=70`} alt={name} />
        <p><strong>{name}</strong> · {fmtPrice(upsell.price_egp, lang)}</p>
        <div className="upsell-actions">
          <button className="btn-primary" onClick={() => { setUpsell(null); setOpenProduct(upsell); }}>{t.addToCart}</button>
          <button className="btn-ghost" onClick={() => { setUpsell(null); router.push("/checkout"); }}>{t.checkout}</button>
          <button className="btn-ghost" onClick={() => { setUpsell(null); setCartOpen(true); }}>{t.viewCart}</button>
        </div>
        <button className="link-btn" onClick={() => setUpsell(null)}>{t.skipUpsell}</button>
        <p className="muted small">{t.subtotal}: {fmtPrice(subtotal, lang)}</p>
      </div>
    </div>
  );
}

export function Toast() {
  const { toast } = useStore();
  if (!toast) return null;
  return <div className="toast" role="status">{toast}</div>;
}
