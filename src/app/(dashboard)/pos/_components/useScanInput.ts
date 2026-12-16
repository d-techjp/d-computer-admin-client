"use client";

import { useEffect, useRef } from "react";

/** Máy quét gõ mỗi ký tự cách nhau vài ms; người gõ tay chậm hơn nhiều */
const MAX_KEY_GAP_MS = 60;
/** Ít nhất bấy nhiêu phím nhanh liên tiếp mới coi là máy quét */
const MIN_BURST_KEYS = 4;
/** Hết chuỗi phím nhanh mà không thấy Enter thì tự gửi sau chừng này */
const IDLE_SUBMIT_MS = 150;

/**
 * Chuẩn hoá mã quét được. Windows bật bộ gõ tiếng Nhật thì máy quét gõ ra ký tự
 * toàn góc (ＮＧＰＣ０００２) và dấu `-` thành `ー`: NFKC đưa về ASCII, các loại gạch
 * ngang về `-`.
 */
export function normalizeScannedCode(raw: string) {
  return raw
    .normalize("NFKC")
    .replace(/[ー‐‑‒–—―−]/g, "-")
    .replace(/\s+/g, "")
    .toUpperCase();
}

/**
 * Nhận biết máy quét trong ô tìm của quầy, kể cả khi:
 * - Bộ gõ tiếng Nhật đang bật: Enter của máy quét bị IME dùng để chốt chữ, không
 *   tới được ô → không có "Enter" nào để bắt.
 * - Máy quét cấu hình không gửi Enter sau mã.
 * Cả hai trường hợp: chuỗi phím nhanh kết thúc rồi im → tự gửi như một lần quét.
 *
 * `onSubmit(value, scanned)`: `scanned` = đến từ máy quét (ô phải xoá ngay, không
 * khớp thì báo lỗi), `false` = người gõ tay rồi Enter.
 */
export function useScanInput(
  getValue: () => string,
  onSubmit: (value: string, scanned: boolean) => void,
) {
  const burstRef = useRef({ count: 0, last: 0 });
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef({ getValue, onSubmit });
  useEffect(() => {
    latest.current = { getValue, onSubmit };
  }, [getValue, onSubmit]);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  const fire = (scanned: boolean) => {
    clearTimeout(timerRef.current);
    burstRef.current = { count: 0, last: 0 };
    const value = latest.current.getValue();
    if (value.trim()) latest.current.onSubmit(value, scanned);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const now = event.timeStamp;
    const burst = burstRef.current;
    const isBurst = burst.count >= MIN_BURST_KEYS && now - burst.last <= MAX_KEY_GAP_MS;

    if (event.key === "Enter") {
      // IME đang soạn chữ: Enter này chỉ chốt chữ, đợi chữ vào ô rồi mới gửi
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => fire(true), 50);
        return;
      }
      event.preventDefault();
      fire(isBurst);
      return;
    }

    burstRef.current = {
      count: now - burst.last <= MAX_KEY_GAP_MS ? burst.count + 1 : 1,
      last: now,
    };
    clearTimeout(timerRef.current);
    if (burstRef.current.count >= MIN_BURST_KEYS) {
      timerRef.current = setTimeout(() => fire(true), IDLE_SUBMIT_MS);
    }
  };

  return { onKeyDown };
}
