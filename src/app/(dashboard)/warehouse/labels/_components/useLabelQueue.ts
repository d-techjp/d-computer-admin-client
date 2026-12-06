"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { App } from "antd";

import { MAX_LABELS_PER_PRINT } from "@/lib/labels/labelFormats";
import { lookupVariant } from "@/lib/api/variantLookup";
import type { LabelLine, ScannedVariant } from "@/types/label";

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
      const index = prev.findIndex((line) => line.variant.variantId === variant.variantId);
      if (index < 0) return [...prev, { variant, copies: clampCopies(copies) }];
      return prev.map((line, i) =>
        i === index ? { ...line, copies: clampCopies(line.copies + copies) } : line,
      );
    });
  }, []);

  const showError = useCallback(
    (error: unknown) =>
      message.error(error instanceof Error ? error.message : "Không tra được mã sản phẩm"),
    [message],
  );

  const addByCode = useCallback(
    async (code: string, copies = 1) => {
      const trimmed = code.trim();
      if (!trimmed) return false;

      setAdding(true);
      try {
        merge(await lookupVariant(trimmed), copies);
        return true;
      } catch (error) {
        showError(error);
        return false;
      } finally {
        setAdding(false);
      }
    },
    [merge, showError],
  );

  const setCopies = useCallback((variantId: string, copies: number) => {
    setLines((prev) =>
      prev.map((line) =>
        line.variant.variantId === variantId ? { ...line, copies: clampCopies(copies) } : line,
      ),
    );
  }, []);

  const remove = useCallback((variantId: string) => {
    setLines((prev) => prev.filter((line) => line.variant.variantId !== variantId));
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

  return { lines, adding, totalLabels, addByCode, setCopies, remove, clear };
}
