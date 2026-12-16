import { GOVERNORATES } from "./governorates";

/**
 * Customer-facing delivery prices by governorate (EGP).
 * Approved table (market-researched 2026-12-09, subsidised so the fee
 * does not scare customers off): 70 / 80 / 90 / 110 / 130 / 150.
 * Free over FREE_OVER (NEXT_PUBLIC_FREE_DELIVERY_OVER, default 2000).
 * Edit the numbers here and redeploy to change prices — checkout,
 * WhatsApp message and the server total all read from this file.
 */
const FEE_BY_EN: Record<string, number> = {
  Cairo: 70,
  Giza: 70,
  Alexandria: 80,
  Beheira: 80,
  // Delta & Canal
  Qalyubia: 90,
  Sharqia: 90,
  Gharbia: 90,
  Monufia: 90,
  Dakahlia: 90,
  "Kafr El Sheikh": 90,
  Damietta: 90,
  Ismailia: 90,
  "Port Said": 90,
  Suez: 90,
  // Faiyum → Sohag
  Faiyum: 110,
  "Beni Suef": 110,
  Minya: 110,
  Assiut: 110,
  Sohag: 110,
  // Qena → Aswan, Red Sea, Matrouh
  Qena: 130,
  Luxor: 130,
  Aswan: 130,
  "Red Sea": 130,
  Matrouh: 130,
  // Sinai & New Valley
  "North Sinai": 150,
  "South Sinai": 150,
  "New Valley": 150,
};

export function deliveryFeeFor(governorate: string, subtotal: number, freeOver: number): number | null {
  const g = GOVERNORATES.find((x) => x.ar === governorate || x.en === governorate);
  if (!g) return null;
  if (subtotal >= freeOver) return 0;
  return FEE_BY_EN[g.en] ?? null;
}
