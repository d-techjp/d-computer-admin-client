"use client";

import { Alert, App, Button, Input, Modal } from "antd";
import { Copy } from "lucide-react";

import type { CreatedApiKey } from "@/types/apiKey";

interface NewKeyModalProps {
  apiKey: CreatedApiKey | null;
  onClose: () => void;
}

/**
 * Hiện key vừa tạo đúng một lần. Chỉ đóng được bằng nút "Đã lưu key": bấm nhầm ra
 * ngoài là mất key, phải tạo lại.
 */
export function NewKeyModal({ apiKey, onClose }: NewKeyModalProps) {
  const { message } = App.useApp();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(apiKey?.key ?? "");
      message.success("Đã copy key");
    } catch {
      message.error("Trình duyệt không cho copy tự động — hãy bôi đen và copy tay");
    }
  };

  return (
    <Modal
      title={`Key mới: ${apiKey?.name ?? ""}`}
      open={apiKey !== null}
      closable={false}
      maskClosable={false}
      keyboard={false}
      destroyOnHidden
      footer={
        <Button type="primary" onClick={onClose}>
          Đã lưu key
        </Button>
      }
    >
      <div className="flex flex-col gap-4 py-2">
        <Alert
          type="warning"
          showIcon
          message="Key chỉ hiện một lần này"
          description="Đóng lại là không xem được nữa. Dán thẳng vào phần mềm ở shop hoặc gửi riêng cho người phụ trách, không gửi qua nhóm chat."
        />
        <div className="flex gap-2">
          <Input
            readOnly
            aria-label="API key"
            className="font-mono"
            value={apiKey?.key ?? ""}
            onFocus={(event) => event.target.select()}
          />
          <Button icon={<Copy size={16} />} onClick={() => void copy()}>
            Copy
          </Button>
        </div>
      </div>
    </Modal>
  );
}
