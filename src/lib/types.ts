export type Category = "tops" | "bottoms" | "outfits";
export type Gender = "female" | "male" | "unisex";
export type Tier = "standard" | "premium";

export interface Product {
  code: string;
  name_ar: string;
  name_en: string;
  category: Category;
  gender: Gender;
  tier: Tier;
  price_egp: number;
  old_price_egp: number | null;
  sizes: string[];
  colors: string[];
  image_url: string;
  description_ar: string;
  description_en: string;
  orders_count: number;
  active: boolean;
  cost_egp: number;
  stock_qty: number | null;
}

export interface CartItem {
  code: string;
  size: string;
  color: string;
  qty: number;
}

export interface User {
  name: string;
  email: string;
  mobile: string;
  passwordHash: string; // SHA-256 hex, never a plain password
  createdAt: string;
}

export interface OrderPayload {
  customer_name: string;
  mobile: string;
  whatsapp_same: boolean;
  governorate: string;
  city_area: string;
  address: string;
  notes: string;
  items: { code: string; name: string; size: string; color: string; qty: number; price: number }[];
  total_egp: number;
}
