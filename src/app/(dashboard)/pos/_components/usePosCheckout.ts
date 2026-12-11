"use client";

import { useEffect, useRef, useState } from "react";
import { App } from "antd";

import {
  cancelPosCollect,
  cancelPosOrder,
  collectPosPayment,
  createPosOrder,
  fetchPosPayment,
  listPosReaders,
  simulatePosTap,
  type CreatePosOrderPayload,
  type PosPayment,
  type PosPaymentMethod,
  type PosReaders,
} from "@/lib/api/pos";
import type { Order, OrderSource } from "@/types/order";
import { formatCurrency } from "@/lib/utils";

import { errorMessage } from "./posTypes";

const POLL_INTERVAL_MS = 1500;

interface UsePosCheckoutOptions {
  total: number;
  /** Nội dung đơn (món, khách, giảm giá) tại thời điểm bấm xác nhận */
  buildOrder: () => Omit<CreatePosOrderPayload, "paymentMethod">;
  /** Đã thu tiền xong và người dùng đóng hộp thoại — dọn giỏ cho đơn mới */
  onPaid: () => void;
}

function toPayment(order: Order): PosPayment {
  return {
    orderId: order.id,
    orderCode: order.code,
    total: order.total,
    status: order.status,
    paymentStatus: order.paymentStatus,
  };
}

/**
 * Bước thanh toán của đơn tại quầy: chọn phương thức -> tạo đơn -> (máy POS)
 * đẩy số tiền xuống máy và poll tới khi có kết quả.
 */
export function usePosCheckout({
  total,
  buildOrder,
  onPaid,
}: UsePosCheckoutOptions) {
  const { message } = App.useApp();

  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<PosPaymentMethod>("stripe_terminal");
  const [cashReceived, setCashReceived] = useState<number | null>(null);
  const [readers, setReaders] = useState<PosReaders>();
  const [readerId, setReaderId] = useState<string>();
  /** Nhân viên bán; `undefined` = người đang đăng nhập. Giữ qua các đơn trong phiên */
  const [salesStaffId, setSalesStaffId] = useState<string>();
  /** Nguồn đơn — mỗi khách một nguồn, nên về lại "Tại cửa hàng" sau mỗi đơn đã thu tiền */
  const [source, setSource] = useState<OrderSource>("store");
  const [payment, setPayment] = useState<PosPayment>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  /** Dòng phụ trên màn hình thành công, vd tiền thối */
  const [successNote, setSuccessNote] = useState<string>();
  /** Tiền khách đưa của đơn tiền mặt vừa xong — để in お預り / お釣り */
  const [successCash, setSuccessCash] = useState<number>();
  const pollTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    listPosReaders()
      .then((response) => {
        setReaders(response);
        setReaderId(response.defaultReaderId ?? response.readers[0]?.id);
      })
      .catch((cause: unknown) =>
        message.error(errorMessage(cause, "Không đọc được danh sách máy POS")),
      );
  }, [message]);

  const stopPolling = () => clearTimeout(pollTimer.current);
  useEffect(() => stopPolling, []);

  const waitingForCard =
    payment?.status === "awaiting_payment" &&
    payment.readerAction?.status === "in_progress";

  // Poll khi máy đang chờ khách chạm thẻ
  useEffect(() => {
    if (!payment || !waitingForCard) return;
    pollTimer.current = setTimeout(async () => {
      try {
        setPayment(await fetchPosPayment(payment.orderId, readerId));
      } catch (cause) {
        setError(errorMessage(cause, "Không đọc được trạng thái thanh toán"));
      }
    }, POLL_INTERVAL_MS);
    return stopPolling;
  }, [payment, waitingForCard, readerId]);

  const changeDue = (cashReceived ?? 0) - total;
  const cashShort =
    method === "cash" && (cashReceived === null || changeDue < 0);
  const canSubmit = !cashShort && (method !== "stripe_terminal" || !!readerId);

  /** Tiền mặt / chuyển khoản: nhân viên đã cầm tiền — tạo đơn là xong luôn */
  const completeManual = async (manual: "cash" | "bank_transfer") => {
    const order = await createPosOrder({
      ...buildOrder(),
      paymentMethod: manual,
      salesStaffId,
      source,
    });
    setSuccessCash(manual === "cash" ? (cashReceived ?? undefined) : undefined);
    setSuccessNote(
      manual === "bank_transfer"
        ? "Thanh toán bằng chuyển khoản"
        : changeDue > 0
          ? `Khách đưa ${formatCurrency(cashReceived ?? 0)} — trả lại ${formatCurrency(changeDue)}`
          : undefined,
    );
    setPayment(toPayment(order));
  };

  const collectOnReader = async () => {
    setSuccessNote(undefined);
    setSuccessCash(undefined);
    const order = await createPosOrder({
      ...buildOrder(),
      paymentMethod: "stripe_terminal",
      salesStaffId,
      source,
    });
    // Hiện bảng thanh toán ngay cả khi đẩy xuống máy lỗi — đơn đã tạo, cho thu lại / huỷ
    setPayment(toPayment(order));
    try {
      setPayment(await collectPosPayment(order.id, readerId));
    } catch (cause) {
      setError(errorMessage(cause, "Không gửi được số tiền xuống máy POS"));
    }
  };

  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      if (method === "stripe_terminal") await collectOnReader();
      else await completeManual(method);
    } catch (cause) {
      message.error(errorMessage(cause, "Không tạo được đơn"));
    } finally {
      setBusy(false);
    }
  };

  /** Thao tác trên đơn đã tạo (thu lại, dừng máy, huỷ…) */
  const run = async (work: () => Promise<PosPayment>, fallback: string) => {
    setBusy(true);
    setError(undefined);
    try {
      setPayment(await work());
    } catch (cause) {
      setError(errorMessage(cause, fallback));
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    stopPolling();
    if (payment?.paymentStatus === "paid") {
      onPaid();
      setSource("store");
    }
    setOpen(false);
    setPayment(undefined);
    setError(undefined);
    setSuccessNote(undefined);
    setCashReceived(null);
  };

  const orderId = payment?.orderId ?? "";

  return {
    open: open || !!payment,
    start: () => {
      setCashReceived(null);
      setOpen(true);
    },
    close,
    /** Đang chờ thẻ hoặc đang gọi API — không cho đóng hộp thoại giữa chừng */
    locked: waitingForCard || busy,
    method,
    setMethod,
    cashReceived,
    setCashReceived,
    changeDue,
    canSubmit,
    submit,
    readers,
    readerId,
    setReaderId,
    salesStaffId,
    setSalesStaffId,
    source,
    setSource,
    payment,
    error,
    busy,
    successNote,
    successCash,
    retry: () =>
      run(
        () => collectPosPayment(orderId, readerId),
        "Không gửi được số tiền xuống máy",
      ),
    stopReader: () =>
      run(() => cancelPosCollect(orderId, readerId), "Không dừng được máy POS"),
    cancelOrder: () =>
      run(
        () => cancelPosOrder(orderId, { readerId, reason: "Huỷ tại quầy" }),
        "Không huỷ được đơn",
      ),
    simulate: (cardNumber: string) =>
      run(
        () => simulatePosTap(orderId, { readerId, cardNumber }),
        "Không giả lập được",
      ),
  };
}

export type PosCheckout = ReturnType<typeof usePosCheckout>;
