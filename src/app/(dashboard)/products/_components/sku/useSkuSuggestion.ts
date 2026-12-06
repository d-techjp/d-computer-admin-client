"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { App } from "antd";

import { suggestSku, type SkuSuggestion } from "@/lib/api/skus";
import { normalizeSku } from "@/lib/sku";

import { planSkus, type SkuRow } from "./planSkus";

interface UseSkuSuggestionOptions {
  categoryId?: string;
  brandId?: string;
  multiVariant: boolean;
  rows: SkuRow[];
  onFill: (index: number, sku: string) => void;
}

/**
 * Xin SKU chuẩn `{DANH MỤC}-{HÃNG}-{SỐ}` mỗi khi đổi danh mục/hãng rồi tự điền
 * vào các dòng chưa gõ tay. Đổi tên phiên bản thì hậu tố SKU tự chạy theo.
 */
export function useSkuSuggestion({
  categoryId,
  brandId,
  multiVariant,
  rows,
  onFill,
}: UseSkuSuggestionOptions) {
  const { message } = App.useApp();
  const [suggestion, setSuggestion] = useState<SkuSuggestion>();
  const [nonce, setNonce] = useState(0);
  /** SKU do máy điền — được phép ghi đè khi gợi ý đổi */
  const autoValues = useRef(new Set<string>());
  const onFillRef = useRef(onFill);
  const rowsRef = useRef(rows);

  useEffect(() => {
    onFillRef.current = onFill;
    rowsRef.current = rows;
  }, [onFill, rows]);

  // Chỉ chạy lại khi gợi ý / tên phiên bản / số dòng đổi — KHÔNG theo chính ô SKU,
  // nếu không người dùng xoá trống ô để gõ lại sẽ bị máy điền đè ngay lập tức
  const namesKey = rows.map((row) => row.name ?? "").join("\u0000");

  useEffect(() => {
    if (!categoryId) return;
    let cancelled = false;
    suggestSku(categoryId, brandId)
      .then((value) => !cancelled && setSuggestion(value))
      .catch((error: unknown) => {
        if (!cancelled) message.warning(error instanceof Error ? error.message : "Không gợi ý được SKU");
      });
    return () => {
      cancelled = true;
    };
  }, [brandId, categoryId, message, nonce]);

  useEffect(() => {
    if (!suggestion) return;
    const changes = planSkus(suggestion.sku, rowsRef.current, multiVariant, autoValues.current);
    changes.forEach(({ index, sku }) => {
      autoValues.current.add(sku);
      onFillRef.current(index, sku);
    });
  }, [multiVariant, namesKey, rows.length, suggestion]);

  /** "Dùng SKU gợi ý": coi các SKU đang gõ là máy điền để được ghi đè, và xin số mới nhất */
  const applySuggestion = useCallback(() => {
    rows.forEach((row) => row.sku && autoValues.current.add(normalizeSku(row.sku)));
    setNonce((value) => value + 1);
  }, [rows]);

  return { suggestion, applySuggestion };
}
