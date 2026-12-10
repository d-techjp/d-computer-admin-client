"use client";

import { Button, InputNumber, Space } from "antd";
import { Minus, Plus } from "lucide-react";

import { MAX_LABELS_PER_PRINT } from "@/lib/labels/labelFormats";

interface LabelCopiesStepperProps {
  /** `0` = món này chưa có trong danh sách tem */
  copies: number;
  onAdd: () => void;
  onCopiesChange: (copies: number) => void;
  onRemove: () => void;
}

/**
 * Ô "số tem" ngay trên dòng sản phẩm: chưa thêm thì là nút Thêm, thêm rồi thì
 * thành − số + để chỉnh tại chỗ. Giảm về 0 = bỏ khỏi danh sách tem.
 */
export function LabelCopiesStepper({
  copies,
  onAdd,
  onCopiesChange,
  onRemove,
}: LabelCopiesStepperProps) {
  if (copies === 0) {
    return (
      <Button size="small" icon={<Plus size={14} />} onClick={onAdd}>
        Thêm
      </Button>
    );
  }

  return (
    <Space.Compact size="small">
      <Button
        aria-label="Bớt một tem"
        icon={<Minus size={14} />}
        onClick={() => (copies > 1 ? onCopiesChange(copies - 1) : onRemove())}
      />
      <InputNumber
        aria-label="Số tem"
        controls={false}
        min={1}
        max={MAX_LABELS_PER_PRINT}
        precision={0}
        value={copies}
        onChange={(value) => value && onCopiesChange(value)}
        style={{ width: 48 }}
        className="[&_input]:text-center"
      />
      <Button
        type="primary"
        aria-label="Thêm một tem"
        icon={<Plus size={14} />}
        disabled={copies >= MAX_LABELS_PER_PRINT}
        onClick={() => onCopiesChange(copies + 1)}
      />
    </Space.Compact>
  );
}
