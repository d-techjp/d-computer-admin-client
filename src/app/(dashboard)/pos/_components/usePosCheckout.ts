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
  newIdempotencyKey,
  simulatePosTap,
  type CreatePosOrderPayload,
  type PosPayment,
  type PosPaymentMethod,
  type PosReaders,
} from "@/lib/api/pos";
import { ApiError } from "@/lib/api/client";
import type { Order, OrderSource } from "@/types/order";
import { formatCurrency } from "@/lib/utils";

import { errorMessage } from "./posTypes";
import { useCheckoutScanGuard } from "./useCheckoutScanGuard";

const POLL_INTERVAL_MS = 1500;
/**
 * Bấm lại trong khoảng này mới tính là "thử lại lần lên đơn vừa lỗi". Lâu hơn thì
 * coi là đơn mới: một giỏ y hệt bán cho khách sau không được trả về đơn cũ.
 */
const RETRY_WINDOW_MS = 10 * 60 * 1000;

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
  /** Khoá bấm đúp: `busy` là state, chưa kịp đổi khi hai cú bấm tới cùng một nhịp */
  const submitting = useRef(false);
  /** Mã của lần lên đơn chưa rõ kết quả, kèm nội dung đơn mà mã đó được cấp cho */
  const attempt = useRef<{ key: string; body: string; at: number }>(undefined);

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

  // Quét mã vạch lúc hộp thoại đang mở không được gõ vào ô tiền hay bấm xác nhận
  useCheckoutScanGuard({
    active: open || !!payment,
    cashReceived,
    setCashReceived,
    onBlocked: () =>
      message.warning({
        key: "pos-checkout-scan",
        content: "Đang thanh toán — đã bỏ qua mã vừa quét",
      }),
  });

  const changeDue = (cashReceived ?? 0) - total;
  const cashShort =
    method === "cash" && (cashReceived === null || changeDue < 0);
  const canSubmit = !cashShort && (method !== "stripe_terminal" || !!readerId);

  /**
   * Lên đơn, bấm lại sau khi mất mạng không sinh đơn thứ hai. Mất mạng thì không
   * biết server đã tạo đơn chưa, nên lần bấm lại gửi CÙNG mã: đơn có rồi thì server
   * trả về chính nó. Đổi nội dung đơn (vd đổi phương thức) là lệnh mới, mã mới.
   */
  const placeOrder = async (payload: CreatePosOrderPayload) => {
    const body = JSON.stringify(payload);
    const now = Date.now();
    const pending = attempt.current;
    if (!pending || pending.body !== body || now - pending.at > RETRY_WINDOW_MS) {
      attempt.current = { key: newIdempotencyKey(), body, at: now };
    }
    try {
      const order = await createPosOrder(payload, attempt.current?.key);
      attempt.current = undefined;
      return order;
    } catch (cause) {
      // Server đã trả lời rõ là từ chối (4xx): chắc chắn chưa có đơn nào
      if (cause instanceof ApiError && cause.status < 500) attempt.current = undefined;
      throw cause;
    }
  };

  /** Tiền mặt / chuyển khoản: nhân viên đã cầm tiền — tạo đơn là xong luôn */
  const completeManual = async (manual: "cash" | "bank_transfer") => {
    const order = await placeOrder({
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
    const order = await placeOrder({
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
    if (!canSubmit || busy || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(undefined);
    try {
      if (method === "stripe_terminal") await collectOnReader();
      else await completeManual(method);
    } catch (cause) {
      message.error(errorMessage(cause, "Không tạo được đơn"));
    } finally {
      submitting.current = false;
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
