import type { PosPaymentMethod } from "@/lib/api/pos";

/** Một dòng có thể bán: biến thể đang bật của sản phẩm đang bán */
export interface SellableVariant {
  variantId: string;
  productName: string;
  /** Tên biến thể; rỗng khi sản phẩm không có biến thể */
  variantName?: string;
  sku: string;
  thumbnail?: string;
  price: number;
  stock: number;
  trackInventory: boolean;
}

export interface CartLine extends SellableVariant {
  quantity: number;
}

export type DiscountMode = "amount" | "percent";

export interface DiscountPreset {
  label: string;
  mode: DiscountMode;
  value: number;
}

export const DISCOUNT_PRESETS: DiscountPreset[] = [
  { label: "5%", mode: "percent", value: 5 },
  { label: "10%", mode: "percent", value: 10 },
  { label: "¥500", mode: "amount", value: 500 },
  { label: "¥1,000", mode: "amount", value: 1000 },
];

export const PAY_METHOD_LABEL: Record<PosPaymentMethod, string> = {
  stripe_terminal: "Máy POS",
  cash: "Tiền mặt",
  bank_transfer: "Chuyển khoản",
};

export const SEARCH_DEBOUNCE_MS = 300;

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function maxQuantity(line: SellableVariant) {
  return line.trackInventory ? line.stock : 999;
}

export function isSoldOut(variant: SellableVariant) {
  return variant.trackInventory && variant.stock <= 0;
}

export function phoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function lineName(line: SellableVariant) {
  return line.variantName
    ? `${line.productName} - ${line.variantName}`
    : line.productName;
}

/** Gợi ý số tiền khách đưa: vừa đủ, rồi làm tròn lên các mệnh giá tiền giấy */
export function cashSuggestions(total: number): number[] {
  if (total <= 0) return [];
  const rounded = [1000, 5000, 10000].map(
    (unit) => Math.ceil(total / unit) * unit,
  );
  return [...new Set([total, ...rounded])].sort((a, b) => a - b).slice(0, 3);
}
