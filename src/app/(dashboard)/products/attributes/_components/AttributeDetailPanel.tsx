"use client";

import { useState } from "react";
import { App, Button, Empty, Input, Popconfirm, Tag, Tooltip } from "antd";
import { Pencil, Plus, Trash2, X } from "lucide-react";

import {
  addAttributeValue,
  deleteAttributeValue,
  updateAttributeValue,
} from "@/lib/api/attributes";
import type { AttributeValue, ProductAttribute } from "@/types/attribute";

import { SortableList } from "./SortableList";

const arrayMove = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/**
 * Chi tiết một thuộc tính: thông tin + nút sửa/xoá ở đầu panel, danh sách giá trị
 * sửa tại chỗ, kéo thả đổi thứ tự. Mỗi thao tác lưu ngay (giá trị có id riêng, sản
 * phẩm đang trỏ vào) rồi báo trang tải lại.
 */
export function AttributeDetailPanel({
  attribute,
  onEdit,
  onDelete,
  onChanged,
}: {
  attribute: ProductAttribute;
  onEdit: () => void;
  onDelete: () => void;
  onChanged: () => Promise<void>;
}) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  // Thứ tự hiển thị giữ cục bộ để kéo thả thấy ngay, không chờ API; dữ liệu mới từ
  // trang (sau khi tải lại) thì đồng bộ theo
  const [values, setValues] = useState(attribute.values);
  const [syncedValues, setSyncedValues] = useState(attribute.values);
  if (attribute.values !== syncedValues) {
    setSyncedValues(attribute.values);
    setValues(attribute.values);
  }

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await action();
      if (success) message.success(success);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không lưu được giá trị");
    } finally {
      // Lỗi giữa chừng (vd. đổi thứ tự lưu được một nửa) thì tải lại để khớp DB
      await onChanged();
      setBusy(false);
    }
  };

  // Dán nhiều dòng = thêm nhiều giá trị; bỏ dòng trống và giá trị đã có
  const add = () => {
    const existing = new Set(values.map((item) => item.value));
    const lines = [...new Set(draft.split("\n").map((line) => line.trim()))].filter(
      (line) => line && !existing.has(line),
    );
    if (lines.length === 0) {
      setDraft("");
      return;
    }
    void run(async () => {
      // Tuần tự: backend tự lấy position kế tiếp, gửi song song sẽ trùng position
      for (const value of lines) await addAttributeValue(attribute.id, value);
      setDraft("");
    }, `Đã thêm ${lines.length} giá trị`);
  };

  const rename = (item: AttributeValue, next: string) => {
    const value = next.trim();
    if (!value || value === item.value) return;
    void run(() => updateAttributeValue(attribute.id, item.id, { value }), "Đã đổi tên giá trị");
  };

  // Ghi lại position theo chỉ số mới, chỉ gửi những giá trị bị dời chỗ
  const reorder = (from: number, to: number) => {
    const order = arrayMove(values, from, to);
    setValues(order);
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
    <section className="bg-card border-line shadow-card flex min-h-0 flex-col rounded-lg border">
      <header className="border-line flex flex-wrap items-start gap-3 border-b p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-fg truncate text-base font-semibold">{attribute.name}</h3>
            {attribute.allowMultiple ? (
              <Tag color="blue">Nhiều giá trị</Tag>
            ) : (
              <Tag>Một giá trị</Tag>
            )}
          </div>
          <div className="text-muted text-xs">
            {attribute.code} · {values.length} giá trị
          </div>
        </div>
        <Button icon={<Pencil size={14} />} onClick={onEdit}>
          Sửa
        </Button>
        <Popconfirm
          title={`Xoá thuộc tính "${attribute.name}"?`}
          description="Xoá luôn mọi giá trị, bộ lọc ở danh mục và gán trên sản phẩm."
          okText="Xoá"
          okButtonProps={{ danger: true }}
          onConfirm={onDelete}
        >
          <Button danger icon={<Trash2 size={14} />}>
            Xoá
          </Button>
        </Popconfirm>
      </header>

      <div className="border-line border-b p-4">
        <div className="flex items-start gap-2">
          <Input.TextArea
            value={draft}
            autoSize={{ minRows: 1, maxRows: 8 }}
            placeholder="Thêm giá trị — dán nhiều dòng để thêm nhiều giá trị một lần"
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
            onPressEnter={(event) => {
              // Enter = thêm, Shift+Enter = xuống dòng
              if (event.shiftKey) return;
              event.preventDefault();
              add();
            }}
          />
          <Button type="primary" icon={<Plus size={16} />} disabled={busy} onClick={add}>
            Thêm
          </Button>
        </div>
        <p className="text-muted mt-2 mb-0 text-xs">
          Kéo tay cầm để đổi thứ tự hiển thị trong bộ lọc. Đổi tên thì mọi sản phẩm đang gắn giá
          trị đó đổi theo; xoá thì sản phẩm mất gán đó.
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {values.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có giá trị" />
        ) : (
          <SortableList
            items={values}
            getId={(item) => item.id}
            disabled={busy}
            onReorder={reorder}
            renderItem={(item, index) => (
              <>
                <span className="text-muted w-6 shrink-0 text-right text-xs">{index + 1}</span>
                <Input
                  key={`${item.id}-${item.value}`}
                  variant="borderless"
                  defaultValue={item.value}
                  maxLength={100}
                  disabled={busy}
                  onBlur={(event) => rename(item, event.target.value)}
                  onPressEnter={(event) => event.currentTarget.blur()}
                />
                <Popconfirm
                  title={`Xoá giá trị "${item.value}"?`}
                  description="Sản phẩm đang gắn giá trị này sẽ mất gán."
                  okText="Xoá"
                  okButtonProps={{ danger: true }}
                  onConfirm={() =>
                    run(() => deleteAttributeValue(attribute.id, item.id), "Đã xoá giá trị")
                  }
                >
                  <Tooltip title="Xoá giá trị">
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<X size={14} />}
                      disabled={busy}
                    />
                  </Tooltip>
                </Popconfirm>
              </>
            )}
          />
        )}
      </div>
    </section>
  );
}
