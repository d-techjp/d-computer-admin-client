"use client";

import type { MouseEvent } from "react";
import { App } from "antd";

interface CopyableTextProps {
  text: string;
  className?: string;
  /** Tên hiện trong thông báo, ví dụ "SKU" → "Đã copy SKU" */
  label?: string;
}

/**
 * Chữ bấm vào là copy, giữ nguyên giao diện như chữ thường (chỉ đổi con trỏ) —
 * dùng cho SKU trong bảng để dán sang POS, phiếu nhập… mà không phải bôi đen.
 */
export function CopyableText({ text, className, label = "SKU" }: CopyableTextProps) {
  const { message } = App.useApp();

  const copy = async (event: MouseEvent) => {
    // Không để click lan lên dòng bảng (mở rộng dòng / điều hướng)
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      message.success(`Đã copy ${label}: ${text}`);
    } catch {
      message.error("Trình duyệt không cho phép copy tự động");
    }
  };

  return (
    <span
      title={`Bấm để copy ${label}`}
      className={`cursor-pointer ${className ?? ""}`}
      onClick={(event) => void copy(event)}
    >
      {text}
    </span>
  );
}
