"use client";

import { Button, InputNumber, Tag, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Trash2 } from "lucide-react";

import { DataTable } from "@/components/common/DataTable";
import { MAX_LABELS_PER_PRINT } from "@/lib/labels/labelFormats";
import { formatCurrency } from "@/lib/utils";
import type { LabelLine } from "@/types/label";

interface LabelQueueTableProps {
  lines: LabelLine[];
  onCopiesChange: (variantId: string, copies: number) => void;
  onRemove: (variantId: string) => void;
}

export function LabelQueueTable({
  lines,
  onCopiesChange,
  onRemove,
}: LabelQueueTableProps) {
  const columns: ColumnsType<LabelLine> = [
    {
      title: "Sản phẩm",
      key: "product",
      render: (_, { variant }) => (
        <div className="min-w-0">
          <div className="font-medium">{variant.productName}</div>
          {variant.variantName && (
            <div className="text-muted text-xs">{variant.variantName}</div>
          )}
          {!variant.sellable && (
            <Tooltip title="Biến thể đang tắt hoặc sản phẩm chưa ở trạng thái Đang bán — quét ở POS sẽ không bán được">
              <Tag color="warning" className="mt-1">
                Ngừng bán
              </Tag>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: "SKU",
      key: "sku",
      render: (_, { variant }) => (
        <span className="font-mono text-xs">{variant.sku}</span>
      ),
    },
    {
      title: "Giá (税込)",
      key: "price",
      align: "right",
      render: (_, { variant }) => formatCurrency(variant.price),
    },
    {
      title: "Số tem",
      key: "copies",
      width: 110,
      render: (_, line) => (
        <InputNumber
          min={1}
          max={MAX_LABELS_PER_PRINT}
          precision={0}
          value={line.copies}
          onChange={(value) =>
            value && onCopiesChange(line.variant.variantId, value)
          }
          style={{ width: 80 }}
        />
      ),
    },
    {
      key: "actions",
      width: 56,
      render: (_, line) => (
        <Button
          type="text"
          danger
          aria-label="Bỏ khỏi danh sách"
          icon={<Trash2 size={16} />}
          onClick={() => onRemove(line.variant.variantId)}
        />
      ),
    },
  ];

  return (
    <DataTable
      rowKey={(line) => line.variant.variantId}
      columns={columns}
      dataSource={lines}
      pagination={false}
      emptyText="Quét hoặc gõ SKU để thêm sản phẩm cần in tem"
    />
  );
}
