"use client";

import { Button, Card, Dropdown, Empty, InputNumber, Tag, Tooltip } from "antd";
import { ChevronDown, X } from "lucide-react";

import { MAX_LABELS_PER_PRINT } from "@/lib/labels/labelFormats";
import { formatNumber } from "@/lib/utils";
import type { LabelLine, LabelPrintOptions } from "@/types/label";

import { LabelPreview } from "./LabelPreview";
import type { CopiesPreset } from "./useLabelQueue";

const COPIES_PRESET_ITEMS: { key: CopiesPreset; label: string }[] = [
  { key: "one", label: "Mỗi món 1 tem" },
  { key: "stock", label: "Bằng số đang tồn kho" },
];

interface LabelQueueListProps {
  lines: LabelLine[];
  options: LabelPrintOptions;
  totalLabels: number;
  onCopiesChange: (variantId: string, copies: number) => void;
  onRemove: (variantId: string) => void;
  onClear: () => void;
  onCopiesPreset: (preset: CopiesPreset) => void;
}

/**
 * Danh sách tem sắp in, mỗi món hiện đúng con tem sẽ in (cùng HTML/CSS với bản in)
 * để soát tên dài / giá trước khi tốn giấy. Thứ tự từ trên xuống = thứ tự in.
 */
export function LabelQueueList({
  lines,
  options,
  totalLabels,
  onCopiesChange,
  onRemove,
  onClear,
  onCopiesPreset,
}: LabelQueueListProps) {
  return (
    <Card
      title={`Danh sách tem${totalLabels > 0 ? ` (${formatNumber(totalLabels)})` : ""}`}
      extra={
        lines.length > 0 && (
          <div className="flex items-center gap-1">
            {/* Vừa nhập kho xong: một chạm là đủ tem cho từng món đang tồn */}
            <Dropdown
              trigger={["click"]}
              menu={{
                items: COPIES_PRESET_ITEMS,
                onClick: ({ key }) => onCopiesPreset(key as CopiesPreset),
              }}
            >
              <Button type="text" size="small">
                Đặt số tem <ChevronDown size={14} />
              </Button>
            </Dropdown>
            <Button type="text" size="small" danger onClick={onClear}>
              Xoá hết
            </Button>
          </div>
        )
      }
      styles={{ body: { padding: 12 } }}
    >
      {lines.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Chưa có tem nào — quét mã hoặc bấm vào sản phẩm bên trái để thêm"
        />
      ) : (
        // Danh sách dài thì cuộn trong khung, nút In ở thẻ trên vẫn trong tầm mắt
        <div className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto pr-1">
          {lines.map((line) => (
            <div
              key={line.variant.variantId}
              className="border-line rounded-lg border p-2"
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-mono text-xs">
                  {line.variant.sku}
                </span>
                {!line.variant.sellable && (
                  <Tooltip title="Biến thể đang tắt hoặc sản phẩm chưa ở trạng thái Đang bán — quét ở POS sẽ không bán được">
                    <Tag color="warning" className="m-0">
                      Ngừng bán
                    </Tag>
                  </Tooltip>
                )}
                <InputNumber
                  size="small"
                  min={1}
                  max={MAX_LABELS_PER_PRINT}
                  precision={0}
                  value={line.copies}
                  onChange={(value) =>
                    value && onCopiesChange(line.variant.variantId, value)
                  }
                  style={{ width: 64 }}
                />
                <span className="text-muted text-xs">tem</span>
                <Tooltip title="Bỏ khỏi danh sách">
                  <Button
                    type="text"
                    size="small"
                    danger
                    aria-label="Bỏ khỏi danh sách"
                    icon={<X size={14} />}
                    onClick={() => onRemove(line.variant.variantId)}
                  />
                </Tooltip>
              </div>
              <LabelPreview variant={line.variant} options={options} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
