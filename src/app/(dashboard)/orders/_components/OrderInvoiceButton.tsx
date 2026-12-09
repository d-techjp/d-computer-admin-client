"use client";

import { useState } from "react";
import { App, Button, Tooltip } from "antd";
import { FileText } from "lucide-react";

import { PrintPreviewModal } from "@/components/common/PrintPreviewModal";
import { fetchOrderReceipt, type OrderReceipt } from "@/lib/api/orders";
import { buildOrderInvoiceHtml, printOrderInvoice } from "@/lib/orderInvoice";

interface OrderInvoiceButtonProps {
  orderId: string;
  /** Chỉ hiện icon (cột thao tác của bảng) thay vì nút có chữ */
  iconOnly?: boolean;
}

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

/**
 * In 請求書 A4 của một đơn: bấm là mở xem trước, in từ đó. In được ở mọi trạng
 * thái đơn — 請求書 là giấy đề nghị thanh toán, khác bill 80mm (chỉ đơn đã thu tiền).
 */
export function OrderInvoiceButton({
  orderId,
  iconOnly,
}: OrderInvoiceButtonProps) {
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [receipt, setReceipt] = useState<OrderReceipt>();

  const show = async () => {
    setReceipt(undefined);
    setOpen(true);
    try {
      setReceipt(await fetchOrderReceipt(orderId));
    } catch (error) {
      setOpen(false);
      message.error(errorText(error, "Không tải được dữ liệu in"));
    }
  };

  const print = () => {
    if (!receipt) return;
    try {
      printOrderInvoice(receipt);
    } catch (error) {
      message.error(errorText(error, "Không mở được hộp thoại in"));
    }
  };

  return (
    <>
      {iconOnly ? (
        <Tooltip title="In 請求書">
          <Button
            type="text"
            size="small"
            icon={<FileText size={16} />}
            aria-label="In 請求書"
            onClick={() => void show()}
          />
        </Tooltip>
      ) : (
        <Button icon={<FileText size={16} />} onClick={() => void show()}>
          In 請求書
        </Button>
      )}
      <PrintPreviewModal
        title="Xem trước 請求書 (A4)"
        open={open}
        html={receipt ? buildOrderInvoiceHtml(receipt) : undefined}
        onClose={() => setOpen(false)}
        onPrint={print}
      />
    </>
  );
}
