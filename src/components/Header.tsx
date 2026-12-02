"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useStore } from "@/lib/store";

export default function Header() {
  const { t, lang, toggleLang, theme, toggleTheme, cartCount, setCartOpen, user } = useStore();
  const router = useRouter();
  const pathname = usePathname();

  const goFilter = (qs: string) => {
    if (pathname !== "/") router.push(`/${qs}`);
    else {
      window.history.replaceState(null, "", `/${qs}`);
      window.dispatchEvent(new CustomEvent("labbesni:filter", { detail: qs }));
      document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <>
      <div className="top-banner">{t.banner}</div>
      <header className="site-header">
        <nav className="nav-links" aria-label="main">
          <button className="nav-btn accent" onClick={() => goFilter("?tier=premium")}>{t.premium}</button>
          <button className="nav-btn" onClick={() => goFilter("")}>{t.allProducts}</button>
          <button className="nav-btn" onClick={() => goFilter("?cat=tops")}>{t.cat_tops}</button>
          <button className="nav-btn" onClick={() => goFilter("?cat=bottoms")}>{t.cat_bottoms}</button>
          <button className="nav-btn" onClick={() => goFilter("?cat=outfits")}>{t.cat_outfits}</button>
        </nav>
        <Link href="/" className="logo" aria-label="Labbesni home">
          لبسني<span className="logo-dot">.</span>
          <small>LABBESNI</small>
        </Link>
        <div className="header-actions">
          <button className="icon-btn" onClick={toggleLang} aria-label="language">{t.langToggle}</button>
          <button className="icon-btn" onClick={toggleTheme} aria-label="theme">{theme === "light" ? "🌙" : "☀️"}</button>
          <Link href="/account" className="icon-btn text-btn">{user ? `👤 ${user.name.split(" ")[0]}` : t.signIn}</Link>
          <button
            className="icon-btn"
            aria-label="search"
            onClick={() => {
              if (pathname !== "/") router.push("/");
              setTimeout(() => document.getElementById("site-search")?.focus(), 60);
            }}
          >🔍</button>
          <button className="icon-btn cart-btn" aria-label="cart" onClick={() => setCartOpen(true)}>
            🛍️{cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </button>
        </div>
      </header>
    </>
  );
}
