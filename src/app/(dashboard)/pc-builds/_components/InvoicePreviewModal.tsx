"use client";

import { useEffect, useState } from "react";
import { App, Button, Modal, Spin } from "antd";
import { Printer } from "lucide-react";

import { fetchPcBuildInvoice } from "@/lib/api/pcBuilds";
import { buildPcBuildInvoiceHtml, printPcBuildInvoice } from "@/lib/pcBuildInvoice";
import type { PcBuildInvoice } from "@/types/pcBuild";

/**
 * Trên màn hình `@page` không có tác dụng: tự vẽ "tờ A4" (khổ + lề như bản in)
 * trên nền xám để xem trước sát với giấy thật.
 */
const PREVIEW_CSS = `html{background:#e5e7eb}
body{width:210mm;min-height:297mm;margin:16px auto;padding:12mm 10mm;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.2)}`;

interface InvoicePreviewModalProps {
  buildId?: string;
  open: boolean;
  onClose: () => void;
}

/** Xem trước 請求書 bằng đúng HTML sẽ in, rồi in thẳng từ modal */
export function InvoicePreviewModal({ buildId, open, onClose }: InvoicePreviewModalProps) {
  const { message } = App.useApp();
  const [invoice, setInvoice] = useState<PcBuildInvoice>();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !buildId) return;
    let cancelled = false;
    queueMicrotask(async () => {
      setLoading(true);
      try {
        const data = await fetchPcBuildInvoice(buildId);
        if (!cancelled) setInvoice(data);
      } catch (error) {
        if (!cancelled) {
          message.error(error instanceof Error ? error.message : "Không tải được dữ liệu in");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [buildId, message, open]);

  const html = invoice
    ? buildPcBuildInvoiceHtml(invoice).replace("</style>", `${PREVIEW_CSS}</style>`)
    : "";

  const print = () => {
    if (!invoice) return;
    try {
      printPcBuildInvoice(invoice);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không mở được hộp thoại in");
    }
  };

  return (
    <Modal
      title="Xem trước 請求書 (A4)"
      open={open}
      onCancel={onClose}
      width={900}
      destroyOnHidden
      footer={[
        <Button key="close" onClick={onClose}>
          Đóng
        </Button>,
        <Button
          key="print"
          type="primary"
          icon={<Printer size={16} />}
          disabled={!invoice}
          onClick={print}
        >
          In
        </Button>,
      ]}
    >
      {loading || !invoice ? (
        <div className="flex h-[70vh] items-center justify-center">
          <Spin />
        </div>
      ) : (
        <iframe
          title="Xem trước 請求書"
          srcDoc={html}
          className="border-line block h-[70vh] w-full rounded-md border"
        />
      )}
    </Modal>
  );
}
