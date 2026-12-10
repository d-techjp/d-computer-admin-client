"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { App } from "antd";

import { MAX_LABELS_PER_PRINT } from "@/lib/labels/labelFormats";
import { lookupVariant } from "@/lib/api/variantLookup";
import type { InventoryStockItem } from "@/types/inventory";
import type { LabelLine, ScannedVariant } from "@/types/label";

/** Cách đặt lại số tem cho cả danh sách một lượt */
export type CopiesPreset = "one" | "stock";

/** Dòng tồn kho đã đủ dữ liệu cho một con tem — khỏi tra lại `/variants/lookup` */
const fromStockItem = (item: InventoryStockItem): ScannedVariant => ({
  variantId: item.variantId,
  sku: item.sku,
  productName: item.productName,
  variantName:
    item.variantName && item.variantName !== item.productName
      ? item.variantName
      : undefined,
  price: item.price ?? 0,
  stock: item.stock,
  trackInventory: item.trackInventory,
  thumbnail: item.thumbnail,
  sellable: item.sellable,
});

const clampCopies = (value: number) =>
  Math.min(Math.max(Math.floor(value) || 1, 1), MAX_LABELS_PER_PRINT);

/**
 * Danh sách tem sắp in: mỗi dòng một biến thể + số tem. Quét/gõ lại đúng mã đã
 * có thì cộng dồn số tem thay vì thêm dòng trùng — quét 5 lần = 5 tem.
 *
 * Mở từ trang khác bằng `?sku=…&qty=…` (vd. vừa nhập kho xong) thì tự thêm sẵn.
 */
export function useLabelQueue() {
  const { message } = App.useApp();
  const searchParams = useSearchParams();
  const [lines, setLines] = useState<LabelLine[]>([]);
  const [adding, setAdding] = useState(false);

  const merge = useCallback((variant: ScannedVariant, copies: number) => {
    setLines((prev) => {
      const index = prev.findIndex(
        (line) => line.variant.variantId === variant.variantId,
      );
      if (index < 0) return [...prev, { variant, copies: clampCopies(copies) }];
      return prev.map((line, i) =>
        i === index
          ? { ...line, copies: clampCopies(line.copies + copies) }
          : line,
      );
    });
  }, []);

  const showError = useCallback(
    (error: unknown) =>
      message.error(
        error instanceof Error ? error.message : "Không tra được mã sản phẩm",
      ),
    [message],
  );

  /**
   * Thêm theo đúng mã quét/gõ. Trả về biến thể vừa thêm, `null` khi không có mã khớp.
   * `quiet`: không báo lỗi khi trượt — ô tìm kiếm dùng chung cho cả quét lẫn gõ từ
   * khoá, nên gõ "ram" rồi Enter không phải là lỗi.
   */
  const addByCode = useCallback(
    async (code: string, { copies = 1, quiet = false } = {}) => {
      const trimmed = code.trim();
      if (!trimmed) return null;

      setAdding(true);
      try {
        const variant = await lookupVariant(trimmed);
        merge(variant, copies);
        return variant;
      } catch (error) {
        if (!quiet) showError(error);
        return null;
      } finally {
        setAdding(false);
      }
    },
    [merge, showError],
  );

  /**
   * Thêm thẳng từ danh sách sản phẩm, mỗi món 1 tem, giữ đúng thứ tự truyền vào —
   * với cuộn 2 tem/hàng, thứ tự này quyết định món nào nằm cạnh món nào.
   * Dòng nào thiếu giá (backend bản cũ) thì tra lại để không in nhầm tem ¥0.
   */
  const addStockItems = useCallback(
    async (items: InventoryStockItem[]) => {
      if (items.length === 0) return;
      if (items.every((item) => item.price !== undefined)) {
        items.forEach((item) => merge(fromStockItem(item), 1));
        return;
      }

      setAdding(true);
      try {
        const results = await Promise.allSettled(
          items.map((item) =>
            item.price !== undefined
              ? fromStockItem(item)
              : lookupVariant(item.sku),
          ),
        );
        results.forEach((result) => {
          if (result.status === "fulfilled") merge(result.value, 1);
        });
        const failed = results.filter(
          (result) => result.status === "rejected",
        ).length;
        if (failed > 0) {
          message.warning(`${failed} sản phẩm không tra được, đã bỏ qua`);
        }
      } finally {
        setAdding(false);
      }
    },
    [merge, message],
  );

  /** Đặt lại số tem cả danh sách: mỗi món 1 tem, hoặc dán đủ cho số đang tồn kho */
  const applyCopiesPreset = useCallback((preset: CopiesPreset) => {
    setLines((prev) =>
      prev.map((line) => ({
        ...line,
        copies:
          preset === "stock" && line.variant.trackInventory
            ? clampCopies(line.variant.stock)
            : 1,
      })),
    );
  }, []);

  const setCopies = useCallback((variantId: string, copies: number) => {
    setLines((prev) =>
      prev.map((line) =>
        line.variant.variantId === variantId
          ? { ...line, copies: clampCopies(copies) }
          : line,
      ),
    );
  }, []);

  const remove = useCallback((variantId: string) => {
    setLines((prev) =>
      prev.filter((line) => line.variant.variantId !== variantId),
    );
  }, []);

  const clear = useCallback(() => setLines([]), []);

  // Ref giữ qua lần mount kép của StrictMode, nên chỉ thêm sẵn đúng một lần
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current) return;
    prefilled.current = true;
    const sku = searchParams.get("sku");
    if (!sku) return;
    const copies = Number(searchParams.get("qty")) || 1;
    lookupVariant(sku)
      .then((variant) => merge(variant, copies))
      .catch(showError);
  }, [merge, searchParams, showError]);

  const totalLabels = lines.reduce((sum, line) => sum + line.copies, 0);

  return {
    lines,
    adding,
    totalLabels,
    addByCode,
    addStockItems,
    applyCopiesPreset,
    setCopies,
    remove,
    clear,
  };
}
