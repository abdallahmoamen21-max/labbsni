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
  weight: ["400", "600", "700", "800", "900"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "لبسني | Labbesni — هدوم حريمي ورجالي",
  description: "هدوم حريمي ورجالي بصور حقيقية، اطلب في دقيقة وأكّد على واتساب. توصيل لكل المحافظات ومجاني فوق ١٥٠٠ ج.م.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-theme="light" suppressHydrationWarning>
      <body className={cairo.className}>
        <StoreProvider>
          <Header />
          <main>{children}</main>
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
