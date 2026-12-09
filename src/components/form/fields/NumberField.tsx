"use client";

import { InputNumber } from "antd";
import type { FieldValues } from "react-hook-form";
import { useController } from "react-hook-form";

import { FormItemLayout } from "../FormItemLayout";
import type { BaseFieldProps } from "./types";

interface NumberFieldProps<T extends FieldValues> extends BaseFieldProps<T> {
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  /** Đơn vị hiển thị sau số, vd "tháng" */
  suffix?: string;
}

/**
 * Ô nhập số nguyên thường (không phải tiền — tiền dùng `CurrencyField`). Xoá
 * trống thì giá trị form là `null`, để phân biệt "chưa khai" với 0.
 */
export function NumberField<T extends FieldValues>({
  name,
  control,
  rules,
  label,
  required,
  helpText,
  disabled,
  className,
  placeholder,
  min = 0,
  max,
  step = 1,
  suffix,
}: NumberFieldProps<T>) {
  const {
    field: { ref, ...field },
    fieldState,
  } = useController({ name, control, rules });

  return (
    <FormItemLayout
      label={label}
      htmlFor={name}
      required={required}
      error={fieldState.error?.message}
      helpText={helpText}
      className={className}
    >
      <InputNumber
        {...field}
        id={name}
        ref={ref}
        status={fieldState.error ? "error" : undefined}
        disabled={disabled}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        precision={0}
        suffix={suffix}
        // Có đơn vị phía sau thì bỏ nút tăng/giảm: chúng hiện lúc rê chuột và đè
        // lên đơn vị. Số ở đây ngắn (tháng, phần trăm), gõ hoặc phím ↑ ↓ là đủ.
        controls={!suffix}
      />
    </FormItemLayout>
  );
}

export default NumberField;
