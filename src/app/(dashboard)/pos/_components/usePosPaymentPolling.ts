"use client";

import { useEffect, useRef, useState } from "react";

import { fetchPosPayment, type PosPayment } from "@/lib/api/pos";

import { errorMessage } from "./posTypes";

const POLL_INTERVAL_MS = 1500;
const MAX_POLL_INTERVAL_MS = 6000;
/** Lỗi lẻ (rớt Wi-Fi một nhịp) thì lặng lẽ thử lại; liên tiếp bấy nhiêu lần mới báo thu ngân */
const FAILURES_BEFORE_WARNING = 3;

interface PosPaymentPollingOptions {
  payment: PosPayment | undefined;
  /** Máy POS đang chờ khách chạm thẻ */
  active: boolean;
  readerId: string | undefined;
  onUpdate: (payment: PosPayment) => void;
  onError: (message: string | undefined) => void;
}

/**
 * Hỏi trạng thái thanh toán trong lúc máy POS chờ thẻ.
 *
 * Một lần hỏi lỗi KHÔNG được dừng vòng hỏi: trước đây rớt mạng một nhịp là màn hình
 * quay mãi dù khách đã chạm thẻ xong, hộp thoại lại đang khoá không đóng được. Giờ
 * lỗi thì hỏi lại (giãn dần), và chỉ hiện lỗi khi hỏng liên tiếp.
 */
export function usePosPaymentPolling({
  payment,
  active,
  readerId,
  onUpdate,
  onError,
}: PosPaymentPollingOptions) {
  // Đổi giá trị để effect chạy lại sau một lần hỏi lỗi (`payment` lúc đó không đổi)
  const [retry, setRetry] = useState(0);
  const failures = useRef(0);
  const callbacks = useRef({ onUpdate, onError });
  useEffect(() => {
    callbacks.current = { onUpdate, onError };
  }, [onUpdate, onError]);

  useEffect(() => {
    if (!payment || !active) {
      failures.current = 0;
      return;
    }
    let cancelled = false;
    const delay = Math.min(POLL_INTERVAL_MS * (failures.current + 1), MAX_POLL_INTERVAL_MS);
    const timer = setTimeout(async () => {
      try {
        const next = await fetchPosPayment(payment.orderId, readerId);
        if (cancelled) return;
        if (failures.current >= FAILURES_BEFORE_WARNING) callbacks.current.onError(undefined);
        failures.current = 0;
        callbacks.current.onUpdate(next);
      } catch (cause) {
        if (cancelled) return;
        failures.current += 1;
        if (failures.current >= FAILURES_BEFORE_WARNING) {
          callbacks.current.onError(
            `${errorMessage(cause, "Không đọc được trạng thái thanh toán")} — đang thử lại…`,
          );
        }
        setRetry((value) => value + 1);
      }
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [payment, active, readerId, retry]);
}
