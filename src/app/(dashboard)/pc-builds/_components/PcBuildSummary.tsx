"use client";

import { Alert, Button, Card, Input, InputNumber, Tooltip } from "antd";
import { Printer, Save } from "lucide-react";

import { FormItemLayout } from "@/components/form/FormItemLayout";
import { currencyInputFormatter, currencyInputParser, formatCurrency } from "@/lib/utils";

import { isPriceChanged } from "./editorLines";
import { PcBuildOrderSection } from "./PcBuildOrderSection";
import type { PcBuildEditorState } from "./usePcBuildEditor";

interface PcBuildSummaryProps {
  editor: PcBuildEditorState;
  onPreview: () => void;
}

/** Cột phải: tên cấu hình, phí lắp ráp, tổng tiền, cảnh báo, lưu / in */
export function PcBuildSummary({ editor, onPreview }: PcBuildSummaryProps) {
  const { form, totals, lines, build, dirty, saving, shortageCount } = editor;
  const priceChangedCount = lines.filter(isPriceChanged).length;
  const printBlocked = !build ? "Lưu cấu hình trước khi in" : dirty ? "Có thay đổi chưa lưu" : "";

  return (
    // Sticky đặt ở thẻ bọc: CSS của antd Card ép `position: relative` đè class
    // Tailwind, khiến `top-4` chỉ đẩy thẻ lệch xuống 16px mà không dính
    <div className="xl:sticky xl:top-4">
      <Card title="Tổng tiền">
        <div className="flex flex-col gap-4">
          <FormItemLayout label="Tên cấu hình" required>
            <Input
              placeholder="VD: Gaming i5 + RX6700XT"
              maxLength={150}
              value={form.name}
              onChange={(event) => editor.updateForm({ name: event.target.value })}
            />
          </FormItemLayout>

          <FormItemLayout
            label="Phí lắp ráp (税込)"
            helpText="Nhân viên nhập tay, in thành dòng “組立工賃”"
          >
            <InputNumber<number>
              min={0}
              precision={0}
              step={1000}
              prefix="¥"
              formatter={currencyInputFormatter}
              parser={(value) => Number(currencyInputParser(value)) || 0}
              value={form.assemblyFee}
              onChange={(value) => editor.updateForm({ assemblyFee: value ?? 0 })}
              className="w-full"
            />
          </FormItemLayout>

          <FormItemLayout label="Ghi chú nội bộ">
            <Input.TextArea
              autoSize={{ minRows: 2, maxRows: 5 }}
              maxLength={2000}
              value={form.note}
              onChange={(event) => editor.updateForm({ note: event.target.value })}
            />
          </FormItemLayout>

          <div className="border-line flex flex-col gap-1.5 border-t pt-3 text-sm">
            <SummaryRow label="Linh kiện" value={formatCurrency(totals.partsTotal)} />
            <SummaryRow label="Phí lắp ráp" value={formatCurrency(form.assemblyFee || 0)} />
            <div className="flex items-baseline justify-between pt-1">
              <span className="font-semibold">Tổng (税込)</span>
              <span className="text-brand text-xl font-bold">{formatCurrency(totals.total)}</span>
            </div>
            <SummaryRow
              label="Trong đó thuế 10%"
              value={formatCurrency(totals.includedTax)}
              muted
            />
          </div>

          {shortageCount > 0 && (
            <Alert
              type="error"
              showIcon
              message={`${shortageCount} linh kiện không đủ tồn kho — kiểm tra lại trước khi chốt với khách`}
            />
          )}
          {priceChangedCount > 0 && (
            <Alert
              type="info"
              showIcon
              message={`${priceChangedCount} linh kiện đã đổi giá so với lần lưu trước. Tổng trên đây theo giá hiện tại; bấm Lưu để cập nhật vào 請求書.`}
            />
          )}

          <Button
            type="primary"
            size="large"
            icon={<Save size={18} />}
            loading={saving}
            onClick={() => void editor.save()}
          >
            {build ? "Lưu cấu hình" : "Tạo cấu hình"}
          </Button>
          <Tooltip title={printBlocked}>
            <Button
              size="large"
              icon={<Printer size={18} />}
              disabled={!!printBlocked}
              onClick={onPreview}
            >
              Xem trước & in 請求書
            </Button>
          </Tooltip>
          <PcBuildOrderSection editor={editor} />
        </div>
      </Card>
    </div>
  );
}

function SummaryRow({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={muted ? "text-muted flex justify-between text-xs" : "flex justify-between"}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
