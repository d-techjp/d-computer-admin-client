"use client";

import { useEffect, useState } from "react";
import { Tooltip, Typography } from "antd";
import { CircleAlert, CircleCheck, Loader2, TriangleAlert } from "lucide-react";

import { checkSkuAvailability } from "@/lib/api/skus";
import { normalizeSku, SKU_FORMAT_MESSAGE, SKU_PATTERN } from "@/lib/sku";

const CHECK_DEBOUNCE_MS = 400;

type Tone = "success" | "warning" | "danger" | "secondary";

interface SkuStatusProps {
  sku?: string;
  /** Tiền tố chuẩn từ gợi ý — SKU khác tiền tố chỉ nhắc, không chặn */
  prefix?: string;
  /** Chỉ hiện icon + tooltip (bảng nhiều phiên bản) */
  compact?: boolean;
}

/** Báo ngay khi gõ: sai ký tự, đã có sản phẩm dùng, hay khác chuẩn gợi ý. */
export function SkuStatus({ sku, prefix, compact }: SkuStatusProps) {
  const normalized = normalizeSku(sku ?? "");
  const validFormat = normalized.length >= 2 && SKU_PATTERN.test(normalized);
  const [checked, setChecked] = useState<{ sku: string; available: boolean }>();

  useEffect(() => {
    if (!validFormat) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      checkSkuAvailability(normalized)
        .then((result) => !cancelled && setChecked({ sku: normalized, available: result.available }))
        .catch(() => undefined);
    }, CHECK_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [normalized, validFormat]);

  if (!normalized) return null;

  const current = checked?.sku === normalized ? checked : undefined;
  let tone: Tone;
  let text: string;
  if (!validFormat) {
    [tone, text] = ["danger", SKU_FORMAT_MESSAGE];
  } else if (!current) {
    [tone, text] = ["secondary", "Đang kiểm tra SKU…"];
  } else if (!current.available) {
    [tone, text] = ["danger", "Đã có sản phẩm dùng SKU này"];
  } else if (prefix && !normalized.startsWith(prefix)) {
    [tone, text] = ["warning", `Khác chuẩn gợi ý (${prefix}…) — vẫn lưu được`];
  } else {
    [tone, text] = ["success", "SKU dùng được"];
  }

  const Icon = { success: CircleCheck, warning: TriangleAlert, danger: CircleAlert, secondary: Loader2 }[tone];
  const icon = <Icon size={14} className={tone === "secondary" ? "animate-spin" : undefined} />;

  if (compact) {
    return (
      <Tooltip title={text}>
        <Typography.Text type={tone} className="inline-flex h-8 items-center" aria-label={text}>
          {icon}
        </Typography.Text>
      </Tooltip>
    );
  }
  return (
    <Typography.Text type={tone} className="inline-flex items-center gap-1 text-xs">
      {icon}
      {text}
    </Typography.Text>
  );
}
