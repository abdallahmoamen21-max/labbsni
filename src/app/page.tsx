"use client";
import { useState } from "react";
import Hero from "@/components/Hero";
import Tagline from "@/components/Tagline";
import ProductGrid from "@/components/ProductGrid";
import Reveal from "@/components/Reveal";
import { useStore } from "@/lib/store";
import { fmtNum } from "@/lib/i18n";
import type { Category } from "@/lib/types";

const CAT_IMAGES: Record<Category, string> = {
  tops: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=700&q=70",
  bottoms: "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=700&q=70",
  outfits: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=700&q=70",
};

export default function HomePage() {
  const [query, setQuery] = useState("");
  const { products, loadingProducts, t, lang } = useStore();

  const goCategory = (cat: Category) => {
    const qs = `?cat=${cat}`;
    window.history.replaceState(null, "", `/${qs}`);
    window.dispatchEvent(new CustomEvent("labbesni:filter", { detail: qs }));
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <Hero query={query} setQuery={setQuery} />

      <section id="categories" className="categories">
        <Reveal>
          <h2 className="section-title">{t.shopByCategory}</h2>
        </Reveal>
        <div className="cat-cards">
          {(Object.keys(CAT_IMAGES) as Category[]).map((cat, i) => (
            <Reveal key={cat} delay={i * 110}>
              <button className="cat-card" onClick={() => goCategory(cat)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={CAT_IMAGES[cat]} alt={t[`cat_${cat}` as "cat_tops"]} loading="lazy" />
                <span className="cat-label">
                  {t[`cat_${cat}` as "cat_tops"]}
                  <small>{loadingProducts ? "…" : `${fmtNum(products.filter((p) => p.category === cat).length, lang)} ${t.catCardSub}`}</small>
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      <Tagline />

      <ProductGrid query={query} />
    </>
  );
}
