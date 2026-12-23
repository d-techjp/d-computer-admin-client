import type { CartLine, DiscountMode } from "./posTypes";

const STORAGE_KEY = "d-computer-pos-cart";
/** Giỏ để qua đêm thì giá và tồn kho đã cũ — bỏ, bắt đầu giỏ mới */
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

export interface SavedPosCart {
  lines: CartLine[];
  discountMode: DiscountMode;
  discountValue: number | null;
}

/**
 * Giữ giỏ tại quầy qua một lần tải lại trang.
 *
 * Phiên đăng nhập hết hạn (hoặc tài khoản đăng nhập ở máy khác) là thu ngân bị đẩy
 * về trang đăng nhập giữa chừng; giỏ chỉ nằm trong bộ nhớ nên mất sạch, phải quét
 * lại từ đầu trong khi khách đang đứng chờ. `sessionStorage`: chỉ sống trong tab này,
 * đóng tab là hết.
 */
export function loadPosCart(): SavedPosCart | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<SavedPosCart> & { savedAt?: number };
    const fresh = typeof saved.savedAt === "number" && Date.now() - saved.savedAt < MAX_AGE_MS;
    if (!fresh || !Array.isArray(saved.lines) || saved.lines.length === 0) return null;
    return {
      lines: saved.lines,
      discountMode: saved.discountMode === "percent" ? "percent" : "amount",
      discountValue: typeof saved.discountValue === "number" ? saved.discountValue : null,
    };
  } catch {
    return null;
  }
}

export function savePosCart(cart: SavedPosCart) {
  try {
    if (cart.lines.length === 0) window.sessionStorage.removeItem(STORAGE_KEY);
    else window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...cart, savedAt: Date.now() }));
  } catch {
    /* storage bị chặn — giỏ vẫn chạy trong bộ nhớ như trước */
  }
}
