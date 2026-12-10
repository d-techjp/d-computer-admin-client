"use client";

import { useCallback, useEffect, useState } from "react";

import { LABEL_FORMATS } from "@/lib/labels/labelFormats";
import type { LabelFormatId, LabelPrintOptions } from "@/types/label";

const STORAGE_KEY = "d-computer-label-options";

const DEFAULT_OPTIONS: LabelPrintOptions = {
  format: "roll-50x30",
  showPrice: true,
  startAt: 1,
};

function readSaved(): Partial<LabelPrintOptions> {
  try {
    const saved: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "{}",
    );
    if (typeof saved !== "object" || saved === null) return {};
    const { format, showPrice } = saved as Record<string, unknown>;
    return {
      ...(typeof format === "string" && format in LABEL_FORMATS
        ? { format: format as LabelFormatId }
        : {}),
      ...(typeof showPrice === "boolean" ? { showPrice } : {}),
    };
  } catch {
    return {};
  }
}

/**
 * Cài đặt in, nhớ khổ tem + bật/tắt giá qua các lần mở trang: quầy thường chỉ có
 * một máy in, chọn lại khổ mỗi lần là thừa. `startAt` không nhớ vì nó tuỳ tờ/cuộn
 * đang dùng dở.
 */
export function useLabelPrintOptions() {
  const [options, setOptions] = useState(DEFAULT_OPTIONS);

  // Đọc sau khi mount (không đọc lúc khởi tạo state) để HTML prerender khớp client
  useEffect(() => {
    queueMicrotask(() => setOptions((prev) => ({ ...prev, ...readSaved() })));
  }, []);

  const update = useCallback((patch: Partial<LabelPrintOptions>) => {
    setOptions((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ format: next.format, showPrice: next.showPrice }),
        );
      } catch {
        // Trình duyệt chặn storage (ẩn danh) thì chỉ mất phần ghi nhớ
      }
      return next;
    });
  }, []);

  return [options, update] as const;
}
