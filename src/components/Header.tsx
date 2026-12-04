"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";

const I = {
  sun: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
  ),
  moon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
  ),
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" /></svg>
  ),
  search: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.8-3.8" /></svg>
  ),
  bag: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 12.1a1.8 1.8 0 0 1-1.8 1.9H8a1.8 1.8 0 0 1-1.8-1.9L5 8z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>
  ),
  burger: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
  ),
  mark: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="logo-mark"><path d="M5 8h14l-1.2 12.1a1.8 1.8 0 0 1-1.8 1.9H8a1.8 1.8 0 0 1-1.8-1.9L5 8z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>
  ),
};

export default function Header() {
  const { t, lang, toggleLang, theme, toggleTheme, cartCount, setCartOpen, user, isAdmin, logout } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const [activeQs, setActiveQs] = useState("");

  const [menuOpen, setMenuOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMenuOpen(false); setNavOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [menuOpen]);

  useEffect(() => {
    setActiveQs(window.location.search);
    const onEv = (e: Event) => setActiveQs((e as CustomEvent<string>).detail || "");
    window.addEventListener("labbesni:filter", onEv);
    return () => window.removeEventListener("labbesni:filter", onEv);
  }, [pathname]);

  const goFilter = (qs: string) => {
    setActiveQs(qs);
    if (pathname !== "/") router.push(`/${qs}`);
    else {
      window.history.replaceState(null, "", `/${qs}`);
      window.dispatchEvent(new CustomEvent("labbesni:filter", { detail: qs }));
      document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const navBtn = (qs: string, label: string, accent = false) => (
    <button
      className={`nav-btn${accent ? " accent" : ""}${activeQs === qs ? " active" : ""}`}
      onClick={() => goFilter(qs)}
    >
      {label}
    </button>
  );

  return (
    <>
      <div className="top-banner">{t.banner}</div>
      <header className="site-header">
        <div className="header-zone-start start-wrap">
          <button className="icon-btn burger-btn" aria-label="menu" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)}>{I.burger}</button>
          <nav className="nav-links" aria-label="main">
          {navBtn("?tier=premium", t.premium, true)}
          {navBtn("", t.allProducts)}
          {navBtn("?cat=tops", t.cat_tops)}
          {navBtn("?cat=bottoms", t.cat_bottoms)}
          {navBtn("?cat=outfits", t.cat_outfits)}
          </nav>
        </div>
        <Link href="/" className="logo header-logo" aria-label="Labbesni home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-img" src={theme === "dark" ? "/logo-dark-v2.png" : "/logo-light-v2.png"} alt="LBSNY لبّسني" />
        </Link>
        <div className="header-actions header-zone-end">
          <button className="icon-btn lang-btn" onClick={toggleLang} aria-label="language">{t.langToggle}</button>
          <button className="icon-btn theme-btn" onClick={toggleTheme} aria-label="theme">{theme === "light" ? I.moon : I.sun}</button>
          {user && isAdmin && (
            <Link href="/admin" className="icon-btn text-btn dash-link-btn">
              <span>{t.dashLink}</span>
            </Link>
          )}
          {user ? (
            <div className="acct-wrap" ref={menuRef}>
              <button className="acct-pill" onClick={() => setMenuOpen((o) => !o)} aria-haspopup="menu" aria-expanded={menuOpen}>
                <span>{user.name.split(" ")[0]}</span>
                {I.user}
              </button>
              {menuOpen && (
                <div className="acct-menu" role="menu">
                  <Link href="/account" role="menuitem" onClick={() => setMenuOpen(false)}>{t.account}</Link>
                  <Link href="/account" role="menuitem" onClick={() => setMenuOpen(false)}>{t.orders}</Link>
                  {isAdmin && <Link href="/admin" role="menuitem" onClick={() => setMenuOpen(false)}>{t.dashLink}</Link>}
                  <button role="menuitem" className="acct-logout" onClick={() => { setMenuOpen(false); logout(); }}>{t.logout}</button>
                </div>
              )}
            </div>
          ) : (
            <Link href="/account" className="icon-btn text-btn signin-link">
              {I.user}
              <span>{t.signIn}</span>
            </Link>
          )}
          <button
            className="icon-btn"
            aria-label="search"
            onClick={() => {
              if (pathname !== "/") router.push("/");
              setTimeout(() => document.getElementById("site-search")?.focus(), 60);
            }}
          >{I.search}</button>
          <button className="icon-btn cart-btn" aria-label="cart" onClick={() => setCartOpen(true)}>
            {I.bag}{cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </button>
        </div>
      </header>
      {navOpen && (
        <div className="mobile-menu">
          <button className="mm-item" onClick={() => { setNavOpen(false); goFilter("?tier=premium"); }}>{t.premium}</button>
          <button className="mm-item" onClick={() => { setNavOpen(false); goFilter(""); }}>{t.allProducts}</button>
          <button className="mm-item" onClick={() => { setNavOpen(false); goFilter("?cat=tops"); }}>{t.cat_tops}</button>
          <button className="mm-item" onClick={() => { setNavOpen(false); goFilter("?cat=bottoms"); }}>{t.cat_bottoms}</button>
          <button className="mm-item" onClick={() => { setNavOpen(false); goFilter("?cat=outfits"); }}>{t.cat_outfits}</button>
          <Link className="mm-item" href="/account" onClick={() => setNavOpen(false)}>{t.ordersRecord}</Link>
          <Link className="mm-item" href="/account" onClick={() => setNavOpen(false)}>{t.account}</Link>
          {user && isAdmin && <Link className="mm-item" href="/admin" onClick={() => setNavOpen(false)}>{t.dashLink}</Link>}
          {user ? (
            <button className="mm-item mm-logout" onClick={() => { setNavOpen(false); logout(); }}>{t.logout}</button>
          ) : (
            <Link className="mm-item" href="/account" onClick={() => setNavOpen(false)}>{t.signIn}</Link>
          )}
          <div className="mm-row">
            <button className="mm-chip" onClick={toggleLang}>{t.langToggle}</button>
            <button className="mm-chip" onClick={toggleTheme}>{theme === "light" ? I.moon : I.sun}<span>{t.themeWord}</span></button>
          </div>
        </div>
      )}
    </>
  );
}
