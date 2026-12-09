"use client";

import { useEffect, useState } from "react";
import { App } from "antd";

import { PrintPreviewModal } from "@/components/common/PrintPreviewModal";
import { fetchPcBuildInvoice } from "@/lib/api/pcBuilds";
import { buildPcBuildInvoiceHtml, printPcBuildInvoice } from "@/lib/pcBuildInvoice";
import { useAuthStore } from "@/store/useAuthStore";
import type { PcBuildInvoice } from "@/types/pcBuild";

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
  const staffName = useAuthStore((state) => state.user?.fullName);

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

  const print = () => {
    if (!invoice) return;
    try {
      printPcBuildInvoice(invoice, staffName);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không mở được hộp thoại in");
    }
  };

  return (
    <PrintPreviewModal
      title="Xem trước 請求書 (A4)"
      open={open}
      html={!loading && invoice ? buildPcBuildInvoiceHtml(invoice, staffName) : undefined}
      onClose={onClose}
      onPrint={print}
    />
  );
}
