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
          <div className="ht-cell">
            <span className="ht-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1.5 6.5h12v10h-12z" /><path d="M13.5 10h4l3 3.2v3.3h-7" /><circle cx="5.8" cy="17.8" r="1.9" /><circle cx="17" cy="17.8" r="1.9" /></svg>
            </span>
            <span className="ht-texts"><strong>{t.trust1Title}</strong><span>{t.trust1Sub}</span></span>
          </div>
          <div className="ht-cell">
            <span className="ht-icon">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a9.9 9.9 0 0 0-8.5 15.1L2 22l5-1.5A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.2z" /></svg>
            </span>
            <span className="ht-texts"><strong>{t.trust2Title}</strong><span>{t.trust2Sub}</span></span>
          </div>
          <div className="ht-cell">
            <span className="ht-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h2.2l2-2.5h7.6L17.8 8H20a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9.5A1.5 1.5 0 0 1 4 8z" /><circle cx="12" cy="13.5" r="3.6" /></svg>
            </span>
            <span className="ht-texts"><strong>{t.trust3Title}</strong><span>{t.trust3Sub}</span></span>
          </div>
        </div>
      </div>
    </section>
  );
}
