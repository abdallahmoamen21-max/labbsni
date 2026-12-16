"use client";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { fmtNum } from "@/lib/i18n";
import type { Category, Gender, Tier } from "@/lib/types";
import ProductCard from "./ProductCard";
import Reveal from "./Reveal";

type Sort = "popular" | "priceAsc" | "priceDesc";

function parseQs(qs: string): { tier?: Tier; cat?: Category } {
  const sp = new URLSearchParams(qs.startsWith("?") ? qs.slice(1) : qs);
  const out: { tier?: Tier; cat?: Category } = {};
  if (sp.get("tier") === "premium") out.tier = "premium";
  const c = sp.get("cat");
  if (c === "tops" || c === "bottoms" || c === "outfits") out.cat = c;
  return out;
}

export default function ProductGrid({ query }: { query: string }) {
  const { products, loadingProducts, t, lang } = useStore();
  const [tier, setTier] = useState<Tier | "all">("all");
  const [cat, setCat] = useState<Category | "all">("all");
  const [gender, setGender] = useState<Gender | "all">("all");
  const [sort, setSort] = useState<Sort>("popular");

  // initial filters from URL (?cat= / ?tier=) + header nav events
  useEffect(() => {
    const apply = (qs: string) => {
      const f = parseQs(qs);
      setTier(f.tier ?? "all");
      setCat(f.cat ?? "all");
    };
    apply(window.location.search);
    const onEv = (e: Event) => apply((e as CustomEvent<string>).detail || "");
    window.addEventListener("labbesni:filter", onEv);
    return () => window.removeEventListener("labbesni:filter", onEv);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products.filter((p) => {
      if (tier !== "all" && p.tier !== tier) return false;
      if (cat !== "all" && p.category !== cat) return false;
      if (gender !== "all" && p.gender !== gender && p.gender !== "unisex") return false;
      // Global search across ALL categories (fixes LORA's scoped-search quirk)
      if (q && !`${p.name_ar} ${p.name_en} ${p.code} ${p.description_ar} ${p.description_en}`.toLowerCase().includes(q))
        return false;
      return true;
    });
    list = [...list].sort((a, b) =>
      sort === "priceAsc" ? a.price_egp - b.price_egp : sort === "priceDesc" ? b.price_egp - a.price_egp : b.orders_count - a.orders_count
    );
    return list;
  }, [products, tier, cat, gender, sort, query]);

  const chip = (active: boolean) => `chip${active ? " active" : ""}`;

  return (
    <section id="products" className="products-section">
      <Reveal>
        <h2 className="section-title">{t.allProducts}</h2>
      </Reveal>

      <div className="filters" role="group" aria-label="filters">
        <div className="filter-group">
          <span className="filter-label">{t.filterLevel}</span>
          <div className="chip-row">
            <button className={chip(tier === "all")} onClick={() => setTier("all")}>{t.filterAll}</button>
            <button className={chip(tier === "premium")} onClick={() => setTier("premium")}>{t.premium}</button>
          </div>
        </div>
        <div className="filter-group">
          <span className="filter-label">{t.filterCategory}</span>
          <div className="chip-row">
            <button className={chip(cat === "all")} onClick={() => setCat("all")}>{t.filterAll}</button>
            <button className={chip(cat === "tops")} onClick={() => setCat("tops")}>{t.cat_tops}</button>
            <button className={chip(cat === "bottoms")} onClick={() => setCat("bottoms")}>{t.cat_bottoms}</button>
            <button className={chip(cat === "outfits")} onClick={() => setCat("outfits")}>{t.cat_outfits}</button>
          </div>
        </div>
        <div className="filter-group">
          <span className="filter-label">{t.filterGender}</span>
          <div className="chip-row">
            <button className={chip(gender === "all")} onClick={() => setGender("all")}>{t.filterAll}</button>
            <button className={chip(gender === "female")} onClick={() => setGender("female")}>{t.filterFemale}</button>
            <button className={chip(gender === "male")} onClick={() => setGender("male")}>{t.filterMale}</button>
            <button className={chip(gender === "unisex")} onClick={() => setGender("unisex")}>{t.filterUnisex}</button>
          </div>
        </div>
        <select className="sort-select" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="sort">
          <option value="popular">{t.sortPopular}</option>
          <option value="priceAsc">{t.sortPriceAsc}</option>
          <option value="priceDesc">{t.sortPriceDesc}</option>
        </select>
      </div>

      <p className="results-count" aria-live="polite">
        {loadingProducts ? t.loading : `${fmtNum(filtered.length, lang)} ${t.results}`}
      </p>

      {loadingProducts ? (
        <div className="grid" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton-card"><div className="sk sk-img" /><div className="sk sk-line" /><div className="sk sk-line short" /></div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <p className="empty-note">{t.noResults}</p>
      ) : (
        <div className="grid" key={`${tier}-${cat}-${gender}-${sort}-${query}-${lang}`}>
          {filtered.map((p, i) => (
            <ProductCard key={p.code} p={p} index={i} />
          ))}
        </div>
      )}
    </section>
  );
}
