"use client";
import Link from "next/link";
import { useStore, WHATSAPP } from "@/lib/store";

export default function Footer() {
  const { t } = useStore();
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div>
          <p className="logo light">لبسني<span className="logo-dot">.</span><small>LABBESNI</small></p>
          <p className="muted-light">{t.footerAbout}</p>
        </div>
        <nav className="footer-links" aria-label="footer">
          <Link href="/">{t.allProducts}</Link>
          <Link href="/account">{t.orders}</Link>
          <Link href="/cart">{t.cart}</Link>
          <Link href="/admin">Admin</Link>
        </nav>
        <div>
          <a className="wa-btn" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer">
            💬 {t.contactWhatsapp}
          </a>
          <p className="muted-light" dir="ltr">WhatsApp: +20 104 049 6513</p>
        </div>
      </div>
      <p className="copyright">© 2026 لبسني · Labbesni — {t.rights}</p>
    </footer>
  );
}
