"use client";
import { useStore } from "@/lib/store";

export default function Hero({ query, setQuery }: { query: string; setQuery: (v: string) => void }) {
  const { t } = useStore();
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  return (
    <section className="hero">
      <div className="hero-bg" aria-hidden="true">
        <span className="blob blob-1" /><span className="blob blob-2" /><span className="blob blob-3" />
      </div>
      <div className="hero-inner">
        <p className="hero-kicker pop-in">{t.heroKicker}</p>
        <h1 className="hero-title pop-in d1">{t.heroTitle}</h1>
        <p className="hero-sub pop-in d2">{t.heroSub}</p>
        <div className="hero-cta pop-in d3">
          <button className="btn-primary" onClick={() => scrollTo("products")}>{t.shopBest}</button>
          <button className="btn-ghost" onClick={() => scrollTo("categories")}>{t.shopOutfits}</button>
        </div>
        <div className="hero-search pop-in d4">
          <input
            id="site-search"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            onFocus={() => scrollTo("products")}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
          />
        </div>
        <div className="trust-row">
          <div className="trust-card float-a"><strong>🚚 {t.trust1Title}</strong><span>{t.trust1Sub}</span></div>
          <div className="trust-card float-b"><strong>💬 {t.trust2Title}</strong><span>{t.trust2Sub}</span></div>
          <div className="trust-card float-c"><strong>📸 {t.trust3Title}</strong><span>{t.trust3Sub}</span></div>
        </div>
      </div>
    </section>
  );
}
