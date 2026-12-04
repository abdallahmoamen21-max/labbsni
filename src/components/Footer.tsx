"use client";
import Link from "next/link";
import { useStore, WHATSAPP } from "@/lib/store";

export default function Footer() {
  const { t } = useStore();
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
        <div className="footer-col">
          <h4 className="footer-head">{t.exchangeCol}</h4>
          <p className="footer-policy">{t.exchangePolicy}</p>
        </div>
      </div>
      <div className="footer-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo-img footer-logo-img" src="/logo-dark-v2.png" alt="LBSNY لبّسني" />
        <p className="muted-light">{t.footerAbout}</p>
        <div className="social-row" aria-label="social">
          <span className="social-tile" role="img" aria-label="Instagram" title="Instagram">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" stroke="none" /></svg>
          </span>
          <span className="social-tile" role="img" aria-label="Facebook" title="Facebook">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
          </span>
          <a className="social-tile" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" /></svg>
          </a>
        </div>
      </div>
      <p className="copyright">© 2026 لبسني · Labbesni — {t.rights}</p>
    </footer>
  );
}
