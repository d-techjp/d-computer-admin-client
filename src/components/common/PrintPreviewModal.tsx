"use client";

import { Button, Modal, Spin } from "antd";
import { Printer } from "lucide-react";

/**
 * Trên màn hình `@page` không có tác dụng: tự vẽ "tờ A4" (khổ + lề như bản in)
 * trên nền xám để xem trước sát với giấy thật.
 */
const PREVIEW_CSS = `html{background:#e5e7eb}
body{width:210mm;min-height:297mm;margin:16px auto;padding:10mm;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.2)}`;

interface PrintPreviewModalProps {
  title: string;
  open: boolean;
  /** HTML đầy đủ sẽ in; chưa có (đang tải) thì hiện vòng chờ */
  html?: string;
  onClose: () => void;
  onPrint: () => void;
}

/** Xem trước một trang A4 bằng đúng HTML sẽ in, rồi in thẳng từ modal */
export function PrintPreviewModal({
  title,
  open,
  html,
  onClose,
  onPrint,
}: PrintPreviewModalProps) {
  return (
    <Modal
      title={title}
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
          disabled={!html}
          onClick={onPrint}
        >
          In
        </Button>,
      ]}
    >
      {html ? (
        <iframe
          title={title}
          srcDoc={html.replace("</style>", `${PREVIEW_CSS}</style>`)}
          className="border-line block h-[70vh] w-full rounded-md border"
        />
      ) : (
        <div className="flex h-[70vh] items-center justify-center">
          <Spin />
        </div>
      )}
    </Modal>
  );
}
