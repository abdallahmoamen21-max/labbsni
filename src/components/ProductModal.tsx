"use client";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { productGallery } from "@/lib/products-seed";
import { fmtPrice } from "@/lib/i18n";

export default function ProductModal() {
  const { openProduct: p, setOpenProduct, t, lang, addToCart, showToast, products, setUpsell } = useStore();
  const [imgIdx, setImgIdx] = useState(0);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState("");

  useEffect(() => {
    setImgIdx(0);
    setSize("");
    setColor("");
    setQty(1);
    setErr("");
  }, [p?.code]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenProduct(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpenProduct]);

  const baseGallery = useMemo(() => (p ? productGallery(p) : []), [p]);
  // Per-colour photo (Sheet column R): when the chosen colour has its
  // own photo it becomes the main image; otherwise the main photo stays.
  const colorImg = p && color ? p.color_images?.[color] : undefined;
  const gallery = useMemo(() => {
    if (!colorImg) return baseGallery;
    const sep = colorImg.includes("?") ? "&" : "?";
    const sized = `${colorImg}${sep}auto=format&fit=crop&w=900&q=80`;
    return [sized, ...baseGallery.filter((g) => !g.startsWith(colorImg))];
  }, [baseGallery, colorImg]);
  if (!p) return null;

  const name = lang === "ar" ? p.name_ar : p.name_en;
  const desc = lang === "ar" ? p.description_ar : p.description_en;

  const submit = () => {
    if (!size) return setErr(t.chooseSize);
    if (!color) return setErr(t.chooseColor);
    addToCart(p.code, size, color, qty);
    showToast(`✓ ${t.addedToast}`);
    setOpenProduct(null);
    // Upsell popup — "كمّل طلبك": a popular product from another category
    const suggestion =
      products.find((x) => x.category !== p.category && x.code !== p.code && x.tier === "premium") ||
      products.find((x) => x.code !== p.code);
    if (suggestion) setTimeout(() => setUpsell(suggestion), 250);
  };

  return (
    <div className="modal-backdrop" onClick={() => setOpenProduct(null)} role="dialog" aria-modal="true" aria-label={name}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={() => setOpenProduct(null)} aria-label={t.close}>✕</button>
        <div className="modal-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={imgIdx} className="modal-img" src={gallery[imgIdx]} alt={name} />
          <div className="thumbs">
            {gallery.map((g, i) => (
              <button key={i} className={`thumb${i === imgIdx ? " active" : ""}`} onClick={() => setImgIdx(i)} aria-label={`photo ${i + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g} alt="" />
              </button>
            ))}
          </div>
        </div>
        <div className="modal-info">
          <p className="card-code">{p.code} · {t[`cat_${p.category}` as "cat_tops"]}{p.tier === "premium" ? " · PREMIUM" : ""}</p>
          <h3>{name}</h3>
          <p className="modal-desc">{desc}</p>
          <p className="card-price big">
            <strong>{fmtPrice(p.price_egp, lang)}</strong>
            {p.old_price_egp && <del>{fmtPrice(p.old_price_egp, lang)}</del>}
          </p>

          <label className="opt-label">{t.size}</label>
          <div className="opt-row">
            {p.sizes.map((s) => (
              <button key={s} className={`opt${size === s ? " active" : ""}`} onClick={() => setSize(s)}>{s}</button>
            ))}
          </div>

          <label className="opt-label">{t.color}</label>
          <div className="opt-row">
            {p.colors.map((c) => (
              <button key={c} className={`opt${color === c ? " active" : ""}`} onClick={() => { setColor(c); setImgIdx(0); }}>{c}</button>
            ))}
          </div>

          <label className="opt-label">{t.qty}</label>
          <div className="qty-row">
            <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="-">−</button>
            <span>{qty}</span>
            <button onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="+">+</button>
          </div>

          {err && <p className="form-err">{err}</p>}
          <button className="btn-primary w-full" onClick={submit}>{t.addToCart} · {fmtPrice(p.price_egp * qty, lang)}</button>
        </div>
      </div>
    </div>
  );
}
