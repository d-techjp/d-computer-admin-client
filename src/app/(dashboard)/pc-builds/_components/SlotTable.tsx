"use client";

import { useState } from "react";
import Image from "next/image";
import { Button, InputNumber, Tag, Tooltip } from "antd";
import { ImageOff, Plus, Trash2 } from "lucide-react";

import { CopyableText } from "@/components/common/CopyableText";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { PcBuildComponentRow, PcBuildSlotInfo } from "@/types/pcBuild";

import { ComponentPickerModal } from "./ComponentPickerModal";
import { addLine, isPriceChanged, isShortage, lineFromRow, type EditorLine } from "./editorLines";

const MAX_QUANTITY = 99;

interface SlotTableProps {
  slots: PcBuildSlotInfo[];
  lines: EditorLine[];
  onChange: (updater: (prev: EditorLine[]) => EditorLine[]) => void;
}

/**
 * 9 nhóm linh kiện cố định, mỗi nhóm một hàng: bấm "Chọn" mở danh sách sản
 * phẩm đúng danh mục của nhóm. Một nhóm có thể nhiều dòng (2 ổ SSD khác loại).
 */
export function SlotTable({ slots, lines, onChange }: SlotTableProps) {
  const [picking, setPicking] = useState<PcBuildSlotInfo>();

  const onPick = (row: PcBuildComponentRow) => {
    if (!picking) return;
    const slot = picking.slot;
    onChange((prev) => addLine(prev, lineFromRow(row, slot)));
  };

  const setQuantity = (variantId: string, quantity: number) =>
    onChange((prev) =>
      prev.map((line) => (line.variantId === variantId ? { ...line, quantity } : line)),
    );

  const remove = (variantId: string) =>
    onChange((prev) => prev.filter((line) => line.variantId !== variantId));

  return (
    <div className="border-line overflow-hidden rounded-lg border">
      {slots.map((slot, index) => (
        <SlotRow
          key={slot.slot}
          index={index}
          slot={slot}
          lines={lines.filter((line) => line.slot === slot.slot)}
          onPick={() => setPicking(slot)}
          onQuantity={setQuantity}
          onRemove={remove}
        />
      ))}

      <ComponentPickerModal
        slot={picking}
        pickedVariantIds={lines.map((line) => line.variantId)}
        onClose={() => setPicking(undefined)}
        onPick={onPick}
      />
    </div>
  );
}

interface SlotRowProps {
  index: number;
  slot: PcBuildSlotInfo;
  lines: EditorLine[];
  onPick: () => void;
  onQuantity: (variantId: string, quantity: number) => void;
  onRemove: (variantId: string) => void;
}

function SlotRow({ index, slot, lines, onPick, onQuantity, onRemove }: SlotRowProps) {
  return (
    <div className="border-line grid grid-cols-[180px_1fr] border-b last:border-b-0 even:bg-subtle/50">
      <div className="border-line border-r p-4 font-semibold uppercase">
        {index + 1}. {slot.label}
      </div>
      <div className="flex flex-col gap-2 p-3">
        {lines.map((line) => (
          <LineRow
            key={line.variantId}
            line={line}
            onQuantity={(quantity) => onQuantity(line.variantId, quantity)}
            onRemove={() => onRemove(line.variantId)}
          />
        ))}
        <div>
          {slot.categoryId ? (
            <Button
              type={lines.length > 0 ? "dashed" : "primary"}
              icon={<Plus size={16} />}
              onClick={onPick}
            >
              {lines.length > 0 ? `Thêm ${slot.label}` : `Chọn ${slot.label}`}
            </Button>
          ) : (
            <Tooltip
              title={`Chưa có danh mục mang mã ${slot.categoryCode} — tạo/đặt mã ở trang Danh mục`}
            >
              <Button disabled icon={<Plus size={16} />}>
                Chọn {slot.label}
              </Button>
            </Tooltip>
          )}
        </div>
      </div>
    </div>
  );
}

function LineRow({
  line,
  onQuantity,
  onRemove,
}: {
  line: EditorLine;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const shortage = isShortage(line);
  return (
    <div className="border-line bg-card flex items-center gap-3 rounded-md border p-2">
      <div className="bg-subtle border-line relative h-10 w-10 shrink-0 overflow-hidden rounded border">
        {line.thumbnail ? (
          <Image
            src={line.thumbnail}
            alt={line.sku}
            fill
            unoptimized
            sizes="40px"
            className="object-cover"
          />
        ) : (
          <span className="text-muted flex h-full items-center justify-center">
            <ImageOff size={14} />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-medium">
          {line.productName}
          {line.variantName && <span className="text-muted ml-1 text-sm">{line.variantName}</span>}
        </div>
        <div className="text-muted flex flex-wrap items-center gap-1.5 text-xs">
          <CopyableText text={line.sku} className="font-mono" />
          {!line.missing && (
            <span>· Tồn {line.trackInventory ? formatNumber(line.stock) : "∞"}</span>
          )}
          <LineTags line={line} shortage={shortage} />
        </div>
      </div>
      <div className="w-28 shrink-0 text-right text-sm">{formatCurrency(line.price)}</div>
      <InputNumber
        min={1}
        max={MAX_QUANTITY}
        precision={0}
        value={line.quantity}
        disabled={line.missing}
        status={shortage ? "error" : undefined}
        onChange={(value) => value && onQuantity(value)}
        className="shrink-0" style={{ width: 80 }}
      />
      <div className="w-28 shrink-0 text-right font-semibold">
        {line.missing ? "—" : formatCurrency(Math.round(line.price) * line.quantity)}
      </div>
      <Button
        type="text"
        danger
        aria-label="Bỏ linh kiện"
        icon={<Trash2 size={16} />}
        onClick={onRemove}
      />
    </div>
  );
}

function LineTags({ line, shortage }: { line: EditorLine; shortage: boolean }) {
  if (line.missing) {
    return (
      <Tag color="error" className="m-0">
        Đã bị xoá khỏi hệ thống
      </Tag>
    );
  }
  return (
    <>
      {shortage && (
        <Tag color="error" className="m-0">
          Không đủ tồn (cần {line.quantity})
        </Tag>
      )}
      {!line.sellable && (
        <Tag color="warning" className="m-0">
          Ngừng bán
        </Tag>
      )}
      {isPriceChanged(line) && (
        <Tooltip
          title={`Giá lúc lưu: ${formatCurrency(line.savedPrice ?? 0)} — lưu lại để cập nhật`}
        >
          <Tag color="processing" className="m-0">
            Giá đã đổi
          </Tag>
        </Tooltip>
      )}
    </>
  );
}
