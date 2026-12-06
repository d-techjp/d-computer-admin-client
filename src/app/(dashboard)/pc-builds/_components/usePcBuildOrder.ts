"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { App } from "antd";

import { createPcBuildOrder, type PcBuildOrderPayload } from "@/lib/api/pcBuilds";
import {
  cancelPosCollect,
  cancelPosOrder,
  collectPosPayment,
  fetchPosPayment,
  listPosReaders,
  simulatePosTap,
  type PosPayment,
  type PosReaders,
} from "@/lib/api/pos";
import type { Order } from "@/types/order";

const POLL_INTERVAL_MS = 1500;

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function paymentOf(order: Order): PosPayment {
  return {
    orderId: order.id,
    orderCode: order.code,
    total: order.total,
    status: order.status,
    paymentStatus: order.paymentStatus,
  };
}

/**
 * Tạo đơn từ cấu hình rồi thu tiền — cùng các bước máy POS như màn Bán tại quầy
 * (`/pos/*`), chỉ khác bước tạo đơn đi qua `/pc-builds/:id/order`.
 */
export function usePcBuildOrder(buildId: string | undefined, open: boolean) {
  const { message } = App.useApp();
  const [readers, setReaders] = useState<PosReaders>();
  const [readerId, setReaderId] = useState<string>();
  const [payment, setPayment] = useState<PosPayment>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const pollTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Chỉ đọc danh sách máy khi mở hộp thoại lần đầu — đa số đơn trả tiền mặt
  useEffect(() => {
    if (!open || readers) return;
    listPosReaders()
      .then((response) => {
        setReaders(response);
        setReaderId(response.defaultReaderId ?? response.readers[0]?.id);
      })
      .catch(() => setReaders({ readers: [], testMode: false }));
  }, [open, readers]);

  const waitingForCard =
    payment?.status === "awaiting_payment" && payment.readerAction?.status === "in_progress";

  useEffect(() => {
    if (!payment || !waitingForCard) return;
    pollTimer.current = setTimeout(async () => {
      try {
        setPayment(await fetchPosPayment(payment.orderId, readerId));
      } catch (pollError) {
        setError(errorMessage(pollError, "Không đọc được trạng thái thanh toán"));
      }
    }, POLL_INTERVAL_MS);
    return () => clearTimeout(pollTimer.current);
  }, [payment, waitingForCard, readerId]);

  const run = async (work: () => Promise<PosPayment>, fallback: string) => {
    setBusy(true);
    setError(undefined);
    try {
      setPayment(await work());
    } catch (runError) {
      setError(errorMessage(runError, fallback));
    } finally {
      setBusy(false);
    }
  };

  /** Trả `true` khi đơn đã tạo (kể cả khi đẩy xuống máy POS lỗi — còn thu lại được) */
  const submit = async (payload: PcBuildOrderPayload): Promise<boolean> => {
    if (!buildId) return false;
    const viaTerminal = payload.paymentMethod === "stripe_terminal";
    if (viaTerminal && !readerId) {
      message.error("Chưa chọn máy POS");
      return false;
    }
    setBusy(true);
    setError(undefined);
    try {
      const order = await createPcBuildOrder(buildId, payload);
      setPayment(paymentOf(order));
      if (viaTerminal) {
        await run(
          () => collectPosPayment(order.id, readerId),
          "Không gửi được số tiền xuống máy POS",
        );
      }
      return true;
    } catch (submitError) {
      message.error(errorMessage(submitError, "Không tạo được đơn"));
      return false;
    } finally {
      setBusy(false);
    }
  };

  /** Mở lại đơn máy POS còn đang chờ (đóng hộp thoại giữa chừng) */
  const resume = useCallback(
    async (orderId: string) => {
      setBusy(true);
      try {
        setPayment(await fetchPosPayment(orderId, readerId));
      } catch (resumeError) {
        message.error(errorMessage(resumeError, "Không đọc được trạng thái thanh toán"));
      } finally {
        setBusy(false);
      }
    },
    [message, readerId],
  );

  const reset = () => {
    clearTimeout(pollTimer.current);
    setPayment(undefined);
    setError(undefined);
  };

  const paymentActions = payment && {
    onRetry: () =>
      run(() => collectPosPayment(payment.orderId, readerId), "Không gửi được số tiền xuống máy"),
    onStopReader: () =>
      run(() => cancelPosCollect(payment.orderId, readerId), "Không dừng được máy POS"),
    onCancelOrder: () =>
      run(
        () =>
          cancelPosOrder(payment.orderId, {
            readerId,
            reason: "Huỷ tại quầy (Build PC)",
          }),
        "Không huỷ được đơn",
      ),
    onSimulate: (cardNumber: string) =>
      run(() => simulatePosTap(payment.orderId, { readerId, cardNumber }), "Không giả lập được"),
  };

  return {
    readers,
    readerId,
    setReaderId,
    payment,
    paymentActions,
    error,
    busy,
    waitingForCard,
    submit,
    resume,
    reset,
  };
}
