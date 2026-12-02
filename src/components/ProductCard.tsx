"use client";
import type { Product } from "@/lib/types";
import { fmtPrice } from "@/lib/i18n";
import { useStore } from "@/lib/store";

export default function ProductCard({ p, index }: { p: Product; index: number }) {
  const { lang, t, setOpenProduct } = useStore();
  const name = lang === "ar" ? p.name_ar : p.name_en;
  return (
    <article
      className="product-card"
      style={{ animationDelay: `${Math.min(index, 11) * 60}ms` }}
      onClick={() => setOpenProduct(p)}
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && setOpenProduct(p)}
      aria-label={name}
    >
      <div className="card-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${p.image_url}?auto=format&fit=crop&w=700&q=75`} alt={name} loading="lazy" />
        {p.tier === "premium" && <span className="badge-premium">PREMIUM</span>}
        {p.old_price_egp && (
          <span className="badge-off">-{Math.round((1 - p.price_egp / p.old_price_egp) * 100)}%</span>
        )}
      </div>
      <div className="card-body">
        <h3>{name}</h3>
        <p className="card-code">{p.code} · {t[`cat_${p.category}` as "cat_tops"]}</p>
        <p className="card-price">
          <strong>{fmtPrice(p.price_egp, lang)}</strong>
          {p.old_price_egp && <del>{fmtPrice(p.old_price_egp, lang)}</del>}
        </p>
      </div>
    </article>
  );
}
