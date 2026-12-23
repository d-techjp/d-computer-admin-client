"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { App } from "antd";

import {
  maxQuantity,
  type CartLine,
  type DiscountMode,
  type DiscountPreset,
  type SellableVariant,
} from "./posTypes";
import { loadPosCart, savePosCart } from "./posCartStorage";

/** Giỏ tại quầy + giảm giá cả đơn. */
export function usePosCart() {
  const { message } = App.useApp();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [discountMode, setDiscountMode] = useState<DiscountMode>("amount");
  const [discountValue, setDiscountValue] = useState<number | null>(null);

  const quantityById = useMemo(
    () => new Map(lines.map((line) => [line.variantId, line.quantity])),
    [lines],
  );
  const subtotal = useMemo(
    () => lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
    [lines],
  );
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  const discount = useMemo(() => {
    const value = discountValue ?? 0;
    if (value <= 0) return 0;
    if (discountMode === "percent")
      return Math.floor((subtotal * Math.min(value, 100)) / 100);
    return Math.min(value, subtotal);
  }, [discountMode, discountValue, subtotal]);

  // Quét liên tiếp gọi `add` nhiều lần trước khi React render lại: mọi thay đổi giỏ
  // đi qua `commit` để ref luôn là giỏ mới nhất, kiểm tra tồn kho không dựa trên
  // `lines` cũ của lần render trước
  const linesRef = useRef<CartLine[]>([]);
  const commit = (next: CartLine[]) => {
    linesRef.current = next;
    setLines(next);
  };

  // Giỏ sống qua một lần tải lại trang (bị đẩy về đăng nhập giữa chừng) — xem posCartStorage.
  // Đọc sau khi mount chứ không trong `useState`: server render không có sessionStorage.
  const restored = useRef(false);
  useEffect(() => {
    queueMicrotask(() => {
      const saved = loadPosCart();
      restored.current = true;
      if (!saved) return;
      commit(saved.lines);
      setDiscountMode(saved.discountMode);
      setDiscountValue(saved.discountValue);
    });
  }, []);
  useEffect(() => {
    // Trước khi đọc xong mà ghi là ghi giỏ rỗng đè lên giỏ đang lưu
    if (restored.current) savePosCart({ lines, discountMode, discountValue });
  }, [lines, discountMode, discountValue]);

  /** Thêm 1 vào giỏ. Trả số lượng mới của dòng, `null` khi đã chạm tồn kho */
  const add = (variant: SellableVariant): number | null => {
    const current = linesRef.current;
    const existing = current.find((line) => line.variantId === variant.variantId);
    if (!existing) {
      commit([...current, { ...variant, quantity: 1 }]);
      return 1;
    }
    if (existing.quantity >= maxQuantity(existing)) {
      // SKU thay vì tên: tên sản phẩm PC dài, toast bị kéo dài cả màn hình
      message.warning(`${variant.sku} chỉ còn ${variant.stock} sản phẩm trong kho`);
      return null;
    }
    const quantity = existing.quantity + 1;
    commit(
      current.map((line) => (line.variantId === variant.variantId ? { ...line, quantity } : line)),
    );
    return quantity;
  };

  const setQuantity = (variantId: string, quantity: number) => {
    commit(
      linesRef.current
        .map((line) => (line.variantId === variantId ? { ...line, quantity } : line))
        .filter((line) => line.quantity > 0),
    );
  };

  return {
    lines,
    quantityById,
    itemCount,
    subtotal,
    discount,
    total: subtotal - discount,
    discountMode,
    discountValue,
    /** Nhập số tiền giảm lớn hơn tạm tính — đã bị giới hạn lại */
    discountCapped:
      discountMode === "amount" &&
      (discountValue ?? 0) > subtotal &&
      subtotal > 0,
    add,
    setQuantity,
    clear: () => commit([]),
    setDiscountValue,
    changeDiscountMode: (mode: DiscountMode) => {
      setDiscountMode(mode);
      setDiscountValue(null);
    },
    applyPreset: (preset: DiscountPreset) => {
      setDiscountMode(preset.mode);
      setDiscountValue(preset.value);
    },
    reset: () => {
      commit([]);
      setDiscountValue(null);
    },
  };
}

export type PosCart = ReturnType<typeof usePosCart>;
