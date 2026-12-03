"use client";
import Link from "next/link";
import { useStore, WHATSAPP } from "@/lib/store";

export default function Footer() {
  const { t, theme } = useStore();
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <nav className="footer-col" aria-label="shop">
          <h4 className="footer-head">{t.shopCol}</h4>
          <div className="footer-links">
            <Link href="/?tier=premium">{t.premium}</Link>
            <Link href="/?cat=tops">{t.cat_tops}</Link>
            <Link href="/?cat=bottoms">{t.cat_bottoms}</Link>
            <Link href="/?cat=outfits">{t.cat_outfits}</Link>
          </div>
        </nav>
        <nav className="footer-col" aria-label="account">
          <h4 className="footer-head">{t.myAccount}</h4>
          <div className="footer-links">
            <Link href="/account">{t.orders}</Link>
            <Link href="/cart">{t.cart}</Link>
          </div>
        </nav>
        <div className="footer-col">
          <h4 className="footer-head">{t.needHelp}</h4>
          <div className="footer-links">
            <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer">
              <span dir="ltr">WhatsApp: +20 104 049 6513</span>
            </a>
          </div>
        </div>
      </div>
      <div className="footer-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo-img footer-logo-img" src={theme === "dark" ? "/logo-dark.png" : "/logo-light.png"} alt="LBSNY لبّسني" />
        <p className="muted-light">{t.footerAbout}</p>
      </div>
      <p className="copyright">© 2026 لبسني · Labbesni — {t.rights}</p>
    </footer>
  );
}
