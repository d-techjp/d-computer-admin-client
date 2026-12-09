"use client";

import { useState } from "react";
import { Button, InputNumber, Segmented, Typography } from "antd";
import { ChevronUp, Pencil, Percent, Plus, X } from "lucide-react";

import { formatCurrency } from "@/lib/utils";

import {
  DISCOUNT_PRESETS,
  type DiscountMode,
  type DiscountPreset,
} from "./posTypes";

/**
 * Thu gọn thành một dòng "Giảm giá" — đa số đơn không giảm. Bấm "Thêm" mới mở
 * khung nhập, "Ẩn" để thu lại (vẫn giữ mức giảm); đã có giảm giá thì dòng hiện
 * số tiền giảm kèm nút sửa / bỏ.
 */
export function DiscountField({
  mode,
  value,
  discount,
  capped,
  onModeChange,
  onValueChange,
  onPreset,
}: {
  mode: DiscountMode;
  value: number | null;
  discount: number;
  capped: boolean;
  onModeChange: (mode: DiscountMode) => void;
  onValueChange: (value: number | null) => void;
  onPreset: (preset: DiscountPreset) => void;
}) {
  const [editing, setEditing] = useState(false);
  const active = discount > 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-content">
          Giảm giá
          {active && mode === "percent" && (
            <span className="text-description ml-1 text-xs">({value}%)</span>
          )}
        </span>
        <span className="flex items-center gap-1">
          {active && (
            <span className="text-success font-medium">
              -{formatCurrency(discount)}
            </span>
          )}
          {editing ? (
            <Button
              type="link"
              size="small"
              className="p-0"
              icon={<ChevronUp size={14} />}
              iconPosition="end"
              onClick={() => setEditing(false)}
            >
              Ẩn
            </Button>
          ) : active ? (
            <>
              <Button
                type="text"
                size="small"
                icon={<Pencil size={14} />}
                onClick={() => setEditing(true)}
                aria-label="Sửa giảm giá"
              />
              <Button
                type="text"
                size="small"
                icon={<X size={14} />}
                onClick={() => onValueChange(null)}
                aria-label="Bỏ giảm giá"
              />
            </>
          ) : (
            <Button
              type="link"
              size="small"
              className="p-0"
              icon={<Plus size={14} />}
              onClick={() => setEditing(true)}
            >
              Thêm
            </Button>
          )}
        </span>
      </div>

      {editing && (
        <div className="bg-subtle flex flex-col gap-2 rounded-lg p-3">
          <div className="flex gap-2">
            <Segmented<DiscountMode>
              value={mode}
              onChange={onModeChange}
              options={[
                { value: "amount", label: "¥" },
                {
                  value: "percent",
                  label: <Percent size={14} className="mt-1.5" />,
                },
              ]}
            />
            <InputNumber
              style={{ flex: 1 }}
              min={0}
              max={mode === "percent" ? 100 : undefined}
              step={mode === "percent" ? 1 : 100}
              precision={0}
              value={value}
              onChange={onValueChange}
              placeholder={mode === "percent" ? "Phần trăm" : "Số tiền"}
              suffix={mode === "percent" ? "%" : "円"}
              autoFocus={editing && !active}
            />
          </div>
          <div className="grid grid-cols-4 gap-1">
            {DISCOUNT_PRESETS.map((preset) => (
              <Button
                key={preset.label}
                size="small"
                type={
                  preset.mode === mode && preset.value === value
                    ? "primary"
                    : "default"
                }
                onClick={() => onPreset(preset)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          {capped && (
            <Typography.Text type="warning" className="text-xs">
              Không giảm quá tạm tính — đã giới hạn ở {formatCurrency(discount)}
            </Typography.Text>
          )}
        </div>
      )}
    </div>
  );
}
