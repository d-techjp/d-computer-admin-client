"use client";

import { useEffect, useRef } from "react";

/** Máy quét gõ mỗi ký tự cách nhau vài ms; người gõ tay chậm hơn nhiều */
const MAX_KEY_GAP_MS = 60;
/** Ít nhất bấy nhiêu phím nhanh liên tiếp mới coi là máy quét */
const MIN_BURST_KEYS = 4;
/** Máy quét không gửi Enter (hoặc IME nuốt mất): hết chuỗi phím nhanh thì xử lý sau chừng này */
const IDLE_MS = 150;
/** IME chốt chữ SAU phím Enter — dọn ô thêm một lần nữa sau khi chữ đã vào */
const IME_COMMIT_MS = 80;

interface CheckoutScanGuardOptions {
  /** Hộp thoại thanh toán đang mở */
  active: boolean;
  cashReceived: number | null;
  setCashReceived: (value: number | null) => void;
  /** Vừa chặn một lần quét — báo cho thu ngân biết */
  onBlocked: () => void;
}

/**
 * Chặn máy quét mã vạch khi hộp thoại thanh toán đang mở.
 *
 * Không chặn thì một lần quét lỡ tay chốt luôn đơn: mã JAN 13 số gõ vào ô "Khách
 * đưa" thành số tiền thừa đủ, rồi Enter của máy quét bấm xác nhận. Con trỏ nằm ở
 * nút "Xác nhận" cũng vậy — Enter của máy quét là một cú bấm nút.
 *
 * Nhận ra máy quét bằng chuỗi phím rất nhanh (như `useScanInput`). Khi thấy:
 * nuốt phím Enter kết thúc chuỗi, và trả ô tiền về giá trị trước lúc quét.
 */
export function useCheckoutScanGuard({
  active,
  cashReceived,
  setCashReceived,
  onBlocked,
}: CheckoutScanGuardOptions) {
  const latest = useRef({ cashReceived, setCashReceived, onBlocked });
  useEffect(() => {
    latest.current = { cashReceived, setCashReceived, onBlocked };
  }, [cashReceived, setCashReceived, onBlocked]);

  useEffect(() => {
    if (!active) return;
    let count = 0;
    let lastAt = 0;
    let cashBefore: number | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    let imeTimer: ReturnType<typeof setTimeout> | undefined;

    const restoreCash = () => latest.current.setCashReceived(cashBefore);
    const block = () => {
      clearTimeout(idleTimer);
      count = 0;
      restoreCash();
      latest.current.onBlocked();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      // Giữ phím cũng ra chuỗi phím nhanh, nhưng không phải máy quét
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const now = event.timeStamp;
      const fast = now - lastAt <= MAX_KEY_GAP_MS;
      lastAt = now;

      if (event.key === "Enter") {
        if (!fast || count < MIN_BURST_KEYS) {
          count = 0;
          return;
        }
        // Capture ở window: dừng tại đây thì ô nhập và nút đang focus không nhận được Enter
        event.preventDefault();
        event.stopPropagation();
        block();
        clearTimeout(imeTimer);
        imeTimer = setTimeout(restoreCash, IME_COMMIT_MS);
        return;
      }

      if (fast) {
        count += 1;
      } else {
        count = 1;
        // Phím đầu của chuỗi chưa kịp vào ô — đây là số tiền trước lúc quét
        cashBefore = latest.current.cashReceived;
      }
      clearTimeout(idleTimer);
      if (count >= MIN_BURST_KEYS) idleTimer = setTimeout(block, IDLE_MS);
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      clearTimeout(idleTimer);
      clearTimeout(imeTimer);
    };
  }, [active]);
}
