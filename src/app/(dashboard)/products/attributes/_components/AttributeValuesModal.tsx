"use client";

import { useState } from "react";
import { App, Button, Input, Modal, Popconfirm, Tooltip } from "antd";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import {
  addAttributeValue,
  deleteAttributeValue,
  updateAttributeValue,
} from "@/lib/api/attributes";
import type { AttributeValue, ProductAttribute } from "@/types/attribute";

/**
 * Sửa danh sách giá trị chuẩn của một thuộc tính. Mỗi thao tác lưu ngay (giá
 * trị có id riêng, sản phẩm đang trỏ vào) rồi báo trang tải lại.
 */
export function AttributeValuesModal({
  attribute,
  onClose,
  onChanged,
}: {
  attribute?: ProductAttribute;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await action();
      await onChanged();
      if (success) message.success(success);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không lưu được giá trị");
    } finally {
      setBusy(false);
    }
  };

  if (!attribute) return null;
  const values = attribute.values;

  const add = () => {
    const value = draft.trim();
    if (!value) return;
    void run(async () => {
      await addAttributeValue(attribute.id, value);
      setDraft("");
    });
  };

  const rename = (item: AttributeValue, next: string) => {
    const value = next.trim();
    if (!value || value === item.value) return;
    void run(() => updateAttributeValue(attribute.id, item.id, { value }), "Đã đổi tên giá trị");
  };

  // Đổi chỗ hai giá trị kề nhau: ghi lại position theo chỉ số để dọn luôn số trùng/nhảy cóc
  const move = (index: number, offset: -1 | 1) => {
    const order = [...values];
    [order[index], order[index + offset]] = [order[index + offset], order[index]];
    void run(() =>
      Promise.all(
        order.map((item, position) =>
          item.position === position
            ? null
            : updateAttributeValue(attribute.id, item.id, { position }),
        ),
      ),
    );
  };

  return (
    <Modal
      open
      title={`Giá trị: ${attribute.name}`}
      footer={<Button onClick={onClose}>Đóng</Button>}
      onCancel={onClose}
      width={560}
    >
      <p className="text-muted mb-3 text-sm">
        Đổi tên thì mọi sản phẩm đang gắn giá trị đó đổi theo. Xoá thì sản phẩm mất gán đó.
      </p>
      <div className="space-y-2">
        {values.map((item, index) => (
          <div key={item.id} className="flex items-center gap-2">
            <Input
              key={`${item.id}-${item.value}`}
              defaultValue={item.value}
              maxLength={100}
              disabled={busy}
              onBlur={(event) => rename(item, event.target.value)}
              onPressEnter={(event) => rename(item, event.currentTarget.value)}
            />
            <Tooltip title="Lên">
              <Button
                icon={<ArrowUp size={14} />}
                disabled={busy || index === 0}
                onClick={() => move(index, -1)}
              />
            </Tooltip>
            <Tooltip title="Xuống">
              <Button
                icon={<ArrowDown size={14} />}
                disabled={busy || index === values.length - 1}
                onClick={() => move(index, 1)}
              />
            </Tooltip>
            <Popconfirm
              title={`Xoá giá trị "${item.value}"?`}
              description="Sản phẩm đang gắn giá trị này sẽ mất gán."
              okText="Xoá"
              okButtonProps={{ danger: true }}
              onConfirm={() =>
                run(() => deleteAttributeValue(attribute.id, item.id), "Đã xoá giá trị")
              }
            >
              <Button danger icon={<Trash2 size={14} />} disabled={busy} />
            </Popconfirm>
          </div>
        ))}
        <div className="flex gap-2 pt-2">
          <Input
            value={draft}
            maxLength={100}
            placeholder="Giá trị mới"
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
            onPressEnter={add}
          />
          <Button type="primary" icon={<Plus size={16} />} disabled={busy} onClick={add}>
            Thêm
          </Button>
        </div>
      </div>
    </Modal>
  );
}
