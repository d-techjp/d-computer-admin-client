"use client";

import { useMemo, useState } from "react";
import { App } from "antd";

import {
  lineName,
  maxQuantity,
  type CartLine,
  type DiscountMode,
  type DiscountPreset,
  type SellableVariant,
} from "./posTypes";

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

  const add = (variant: SellableVariant) => {
    const existing = lines.find((line) => line.variantId === variant.variantId);
    if (existing && existing.quantity >= maxQuantity(existing)) {
      message.warning(
        `"${lineName(variant)}" chỉ còn ${variant.stock} sản phẩm`,
      );
      return;
    }
    setLines((current) =>
      current.some((line) => line.variantId === variant.variantId)
        ? current.map((line) =>
            line.variantId === variant.variantId
              ? {
                  ...line,
                  quantity: Math.min(line.quantity + 1, maxQuantity(line)),
                }
              : line,
          )
        : [...current, { ...variant, quantity: 1 }],
    );
  };

  const setQuantity = (variantId: string, quantity: number) => {
    setLines((current) =>
      current
        .map((line) =>
          line.variantId === variantId ? { ...line, quantity } : line,
        )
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
    clear: () => setLines([]),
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
      setLines([]);
      setDiscountValue(null);
    },
  };
}

export type PosCart = ReturnType<typeof usePosCart>;
