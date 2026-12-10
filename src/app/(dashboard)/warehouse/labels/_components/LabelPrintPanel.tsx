"use client";

import { Alert, Button, Card, InputNumber, Select, Switch } from "antd";
import { Printer } from "lucide-react";

import { FormItemLayout } from "@/components/form/FormItemLayout";
import {
  LABEL_FORMAT_OPTIONS,
  LABEL_FORMATS,
  labelsPerSheet,
  MAX_LABELS_PER_PRINT,
} from "@/lib/labels/labelFormats";
import { formatNumber } from "@/lib/utils";
import type { LabelFormatId, LabelPrintOptions } from "@/types/label";

interface LabelPrintPanelProps {
  options: LabelPrintOptions;
  onOptionsChange: (patch: Partial<LabelPrintOptions>) => void;
  totalLabels: number;
  printing: boolean;
  onPrint: () => void;
}

export function LabelPrintPanel({
  options,
  onOptionsChange,
  totalLabels,
  printing,
  onPrint,
}: LabelPrintPanelProps) {
  const format = LABEL_FORMATS[options.format];
  const perSheet = labelsPerSheet(format);
  const sheets = format.sheet
    ? Math.ceil((totalLabels + options.startAt - 1) / perSheet)
    : 0;
  // Cuộn nhiều tem/hàng cũng dùng lưới ô như A4, nhưng đơn vị là "hàng" chứ không phải tờ
  const isRollRows = Boolean(format.sheet?.page);
  const tooMany = totalLabels > MAX_LABELS_PER_PRINT;

  return (
    <Card title="Cài đặt in" className="h-fit">
      <div className="flex flex-col gap-4">
        <FormItemLayout label="Khổ tem">
          {/* Select thay Segmented: 4 khổ trong cột 360px làm tên khổ bị cắt "…" */}
          <Select<LabelFormatId>
            className="w-full"
            options={LABEL_FORMAT_OPTIONS}
            value={options.format}
            onChange={(value) => onOptionsChange({ format: value })}
          />
        </FormItemLayout>

        {format.sheet && (
          <FormItemLayout
            label="Bắt đầu từ ô số"
            helpText={
              isRollRows
                ? "Tem bên trái của hàng đầu đã bóc thì chọn 2"
                : "Tờ đã dùng dở thì bỏ qua các ô đã bóc"
            }
          >
            <InputNumber
              min={1}
              max={perSheet}
              precision={0}
              value={options.startAt}
              onChange={(value) => onOptionsChange({ startAt: value ?? 1 })}
              className="w-full"
            />
          </FormItemLayout>
        )}

        <div className="flex items-center justify-between gap-3">
          <span>In giá (税込)</span>
          <Switch
            checked={options.showPrice}
            onChange={(checked) => onOptionsChange({ showPrice: checked })}
          />
        </div>

        {/* Chữ nhỏ thay cho hai khung Alert: đỡ đẩy danh sách tem xuống dưới màn hình */}
        <div className="text-muted flex flex-col gap-1 text-xs">
          <span>{format.hint}</span>
          {isRollRows && (
            <span>
              Tem xếp theo thứ tự trong danh sách, {format.sheet?.columns} tem
              một hàng: 2 sản phẩm × 1 tem thì 2 mã QR nằm chung một hàng.
            </span>
          )}
        </div>

        {tooMany && (
          <Alert
            type="warning"
            showIcon
            message={`Tối đa ${formatNumber(MAX_LABELS_PER_PRINT)} tem mỗi lần in — chia thành nhiều lần.`}
          />
        )}

        <Button
          type="primary"
          size="large"
          icon={<Printer size={18} />}
          disabled={totalLabels === 0 || tooMany}
          loading={printing}
          onClick={onPrint}
        >
          In {formatNumber(totalLabels)} tem
          {sheets > 0 &&
            ` (${formatNumber(sheets)} ${isRollRows ? "hàng" : "tờ A4"})`}
        </Button>
      </div>
    </Card>
  );
}
