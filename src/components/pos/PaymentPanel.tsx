"use client";

import { useState } from "react";
import Link from "next/link";
import { App, Button, Result, Space, Spin, Tag, Typography } from "antd";
import { Printer } from "lucide-react";

import routes from "@/config/routes";
import { TEST_CARDS, type PosPayment } from "@/lib/api/pos";
import { printOrderReceipt } from "@/lib/printReceipt";
import { formatCurrency } from "@/lib/utils";

/**
 * Bảng thanh toán của đơn tại quầy: chờ máy POS / thành công / huỷ / hoàn tiền.
 * Dùng chung giữa màn POS và "Tạo đơn" từ Build PC.
 */

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function PrintReceiptButton({
  orderId,
  cashReceived,
}: {
  orderId: string;
  cashReceived?: number;
}) {
  const { message } = App.useApp();
  const [printing, setPrinting] = useState(false);

  return (
    <Button
      icon={<Printer size={16} />}
      loading={printing}
      onClick={async () => {
        setPrinting(true);
        try {
          await printOrderReceipt(orderId, { cashReceived });
        } catch (error) {
          message.error(errorMessage(error, "Không in được bill"));
        } finally {
          setPrinting(false);
        }
      }}
    >
      In bill
    </Button>
  );
}

interface PaymentPanelProps {
  payment: PosPayment;
  /** Có thì bấm "In bill" sẽ in kèm お預り / お釣り */
  cashReceived?: number;
  successNote?: string;
  error?: string;
  busy: boolean;
  testMode: boolean;
  onRetry: () => void;
  onStopReader: () => void;
  onCancelOrder: () => void;
  onSimulate: (cardNumber: string) => void;
  onDone: () => void;
  /** Nhãn nút sau khi thu xong — POS là "Đơn mới", màn khác có thể là "Đóng" */
  doneLabel?: string;
}

export function PaymentPanel({
  payment,
  cashReceived,
  successNote,
  error,
  busy,
  testMode,
  onRetry,
  onStopReader,
  onCancelOrder,
  onSimulate,
  onDone,
  doneLabel = "Đơn mới",
}: PaymentPanelProps) {
  const amount = formatCurrency(payment.total);

  if (payment.paymentStatus === "paid" && payment.status === "completed") {
    return (
      <Result
        status="success"
        title={`Đã thu ${amount}`}
        subTitle={
          <>
            <div>Đơn {payment.orderCode} đã hoàn tất, kho đã được trừ.</div>
            {successNote && (
              <div className="text-fg mt-1 font-semibold">{successNote}</div>
            )}
          </>
        }
        extra={[
          <Button key="new" type="primary" onClick={onDone}>
            {doneLabel}
          </Button>,
          <PrintReceiptButton
            key="print"
            orderId={payment.orderId}
            cashReceived={cashReceived}
          />,
          <Link key="detail" href={routes.orders.detail(payment.orderId)}>
            <Button>Xem đơn</Button>
          </Link>,
        ]}
      />
    );
  }

  if (payment.status === "cancelled" && payment.paymentStatus === "unpaid") {
    return (
      <Result
        status="info"
        title="Đã huỷ đơn"
        subTitle={`Đơn ${payment.orderCode} đã huỷ, không thu tiền.`}
        extra={
          <Button type="primary" onClick={onDone}>
            Quay lại
          </Button>
        }
      />
    );
  }

  // Đã trả tiền nhưng đơn bị huỷ do hết hàng — backend tự hoàn tiền
  if (
    payment.paymentStatus === "paid" ||
    payment.paymentStatus === "refunded"
  ) {
    return (
      <Result
        status="warning"
        title="Đơn không hoàn tất được"
        subTitle="Khách đã trả tiền nhưng hàng không đủ — tiền đã được hoàn tự động. Kiểm tra lại đơn."
        extra={
          <Link href={routes.orders.detail(payment.orderId)}>
            <Button type="primary">Xem đơn</Button>
          </Link>
        }
      />
    );
  }

  const action = payment.readerAction;
  const waiting = action?.status === "in_progress";
  const failedMessage =
    action?.status === "failed" ? action.failureMessage : undefined;

  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center">
      <Typography.Title level={2} style={{ margin: 0 }}>
        {amount}
      </Typography.Title>

      {waiting ? (
        <>
          <Spin size="large" />
          <Typography.Text>
            Mời khách chạm, quẹt hoặc cắm thẻ trên máy POS…
          </Typography.Text>
        </>
      ) : (
        <Typography.Text type="secondary">
          Máy POS chưa sẵn sàng thu đơn này
        </Typography.Text>
      )}

      {failedMessage && (
        <Tag color="error">Thẻ bị từ chối: {failedMessage}</Tag>
      )}
      {error && <Tag color="error">{error}</Tag>}

      <Space wrap className="justify-center">
        {waiting ? (
          <Button onClick={onStopReader} loading={busy}>
            Dừng trên máy
          </Button>
        ) : (
          <Button type="primary" onClick={onRetry} loading={busy}>
            Thu lại
          </Button>
        )}
        <Button danger onClick={onCancelOrder} disabled={busy}>
          Huỷ đơn
        </Button>
      </Space>

      {testMode && waiting && (
        <div className="border-line w-full rounded border border-dashed p-3">
          <Typography.Text type="secondary" className="mb-2 block text-xs">
            Sandbox — giả lập khách chạm thẻ trên reader ảo
          </Typography.Text>
          <Space wrap className="justify-center">
            <Button
              size="small"
              disabled={busy}
              onClick={() => onSimulate(TEST_CARDS.success)}
            >
              Thẻ hợp lệ
            </Button>
            <Button
              size="small"
              danger
              disabled={busy}
              onClick={() => onSimulate(TEST_CARDS.declined)}
            >
              Thẻ bị từ chối
            </Button>
          </Space>
        </div>
      )}
    </div>
  );
}
