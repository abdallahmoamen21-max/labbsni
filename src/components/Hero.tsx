"use client";
import { useStore } from "@/lib/store";
import { fmtPrice } from "@/lib/i18n";

export default function Hero({ query, setQuery }: { query: string; setQuery: (v: string) => void }) {
  const { t, lang, products } = useStore();
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  const goOutfits = () => {
    const qs = "?cat=outfits";
    window.history.replaceState(null, "", `/${qs}`);
    window.dispatchEvent(new CustomEvent("labbesni:filter", { detail: qs }));
    scrollTo("products");
  };

  const top = [...products].sort((a, b) => b.orders_count - a.orders_count).slice(0, 3);
  const front = top[0];
  const backA = top[1];
  const backB = top[2];
  const img = (u: string) => `${u}?auto=format&fit=crop&w=700&q=70`;

  return (
    <section className="hero">
      <div className="hero-bg" aria-hidden="true">
        <span className="blob blob-1" /><span className="blob blob-2" /><span className="blob blob-3" />
      </div>
      <div className="hero-inner">
        <div className="hero-grid">
          <div className="hero-text">
            <p className="hero-kicker pop-in"><span className="kicker-dot" />{t.heroKicker}</p>
            <h1 className="hero-title pop-in d1">{t.heroTitle}</h1>
            <p className="hero-sub pop-in d2">{t.heroSub}</p>
            <div className="hero-cta pop-in d3">
              <button className="btn-primary" onClick={() => scrollTo("products")}>{t.shopBest}</button>
              <button className="btn-ghost-light" onClick={goOutfits}>{t.shopOutfits}</button>
            </div>
            <form
              className="hero-search pop-in d4"
              onSubmit={(e) => { e.preventDefault(); scrollTo("products"); }}
            >
              <input
                id="site-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
              />
              <button type="submit" className="btn-primary hero-search-btn">{t.searchBtn}</button>
            </form>
          </div>

          {front && (
            <div className="hero-collage pop-in d2" aria-hidden="true">
              {backA && (
                <div className="hc-card hc-a float-a">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img(backA.image_url)} alt="" loading="lazy" />
                </div>
              )}
              {backB && (
                <div className="hc-card hc-b float-b">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img(backB.image_url)} alt="" loading="lazy" />
                </div>
              )}
              <div className="hc-card hc-front">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img(front.image_url)} alt="" />
                <div className="hc-caption">
                  <strong>{lang === "ar" ? front.name_ar : front.name_en}</strong>
                  <span className="hc-price">{fmtPrice(front.price_egp, lang)}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="hero-trust">
          <p><strong>{t.trust1Title}</strong> {t.trust1Sub}</p>
          <p><strong>{t.trust2Title}</strong> {t.trust2Sub}</p>
          <p><strong>{t.trust3Title}</strong> {t.trust3Sub}</p>
        </div>
      </div>
    </section>
  );
}
