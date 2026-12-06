import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CartDrawer, { Toast, UpsellPopup } from "@/components/CartDrawer";
import ProductModal from "@/components/ProductModal";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const siteTitle = "لبسني | Labbesni — هدوم حريمي ورجالي";
const siteDescription = "هدوم حريمي ورجالي بصور حقيقية، اطلب في دقيقة وأكّد على واتساب. توصيل لكل المحافظات ومجاني فوق ٢٬٠٠٠ ج.م.";

export const metadata: Metadata = {
  metadataBase: new URL("https://labbesni.vercel.app"),
  alternates: { canonical: "/" },
  title: siteTitle,
  description: siteDescription,
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    url: "https://labbesni.vercel.app",
    siteName: "لبسني | Labbesni",
    type: "website",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "لبسني | Labbesni" }],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/og.jpg"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-theme="light" suppressHydrationWarning>
      <body className={cairo.className}>
        <a className="skip-link" href="#main">تخطي إلى المحتوى</a>
        <StoreProvider>
          <Header />
          <main id="main">{children}</main>
          <Footer />
          <CartDrawer />
          <ProductModal />
          <UpsellPopup />
          <Toast />
        </StoreProvider>
      </body>
    </html>
  );
}
