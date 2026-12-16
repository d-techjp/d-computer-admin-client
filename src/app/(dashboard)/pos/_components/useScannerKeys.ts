"use client";

import { useEffect, useRef } from "react";

/** Máy quét USB gõ mỗi ký tự cách nhau vài ms; người gõ tay chậm hơn nhiều */
const MAX_KEY_GAP_MS = 60;
/** Mã ngắn hơn thế này coi như gõ phím lẻ, không phải quét */
const MIN_CODE_LENGTH = 3;

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

/**
 * Bắt máy quét khi con trỏ KHÔNG nằm trong ô nhập (vừa bấm nút +/− ở giỏ, bấm ra
 * nền trang…). Máy quét gõ mã rất nhanh rồi Enter: gom các phím liên tiếp cách nhau
 * < MAX_KEY_GAP_MS, tới Enter thì coi là một lần quét.
 *
 * Enter của lần quét bị chặn lại — không thì nó "bấm" luôn nút đang được focus
 * (vd. nút + của dòng giỏ vừa bấm → cộng nhầm 1).
 *
 * Ô nhập (ô tìm, giảm giá, tiền khách đưa…) tự xử lý phím của nó, ở đây bỏ qua.
 */
export function useScannerKeys(onScan: (code: string) => void, enabled: boolean) {
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!enabled) return;
    let buffer = "";
    let lastAt = 0;

    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditable(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      const now = event.timeStamp;
      const fast = now - lastAt <= MAX_KEY_GAP_MS;
      lastAt = now;

      if (event.key === "Enter") {
        const code = buffer;
        buffer = "";
        if (fast && code.length >= MIN_CODE_LENGTH) {
          event.preventDefault();
          event.stopPropagation();
          onScanRef.current(code);
        }
        return;
      }
      if (event.key.length !== 1) return;
      buffer = fast ? buffer + event.key : event.key;
    };

    // Capture: chặn Enter trước khi tới nút đang focus
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [enabled]);
}
