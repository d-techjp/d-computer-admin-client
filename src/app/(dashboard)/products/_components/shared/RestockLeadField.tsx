"use client";

import { InputNumber } from "antd";
import { useController, useWatch, type Control, type FieldPath, type FieldValues } from "react-hook-form";

import { FormItemLayout } from "@/components/form/FormItemLayout";

/** Khớp trần của backend (`MAX_RESTOCK_LEAD_MONTHS`) */
const MAX_MONTHS = 24;

interface RestockLeadFieldProps<T extends FieldValues> {
  control: Control<T>;
  minName: FieldPath<T>;
  maxName: FieldPath<T>;
  disabled?: boolean;
}

/** Đúng câu storefront sẽ hiện — cùng quy tắc gộp một đầu / hai đầu bằng nhau */
function previewOf(min: number | null, max: number | null) {
  if (min === null && max === null) return null;
  const from = min ?? max;
  const to = max ?? min;
  return from === to ? `入荷まで約${to}ヶ月` : `入荷まで約${from}〜${to}ヶ月`;
}

/**
 * "Dự kiến có hàng sau [1] – [3] tháng" trên MỘT dòng đọc như một câu, thay cho
 * hai `NumberField` rời: hai ô đó bị co hẹp (class `w-full` không ăn khi có
 * suffix), nút tăng/giảm đè lên con số lúc rê chuột. Ở đây ô có bề rộng cố định,
 * bỏ nút tăng/giảm (vẫn dùng được phím ↑ ↓), đơn vị viết một lần ở cuối, và hiện
 * luôn câu tiếng Nhật khách sẽ thấy.
 */
export function RestockLeadField<T extends FieldValues>({
  control,
  minName,
  maxName,
  disabled,
}: RestockLeadFieldProps<T>) {
  const min = useWatch({ control, name: minName }) as number | null;
  const max = useWatch({ control, name: maxName }) as number | null;

  const minField = useController({ name: minName, control });
  const maxField = useController({
    name: maxName,
    control,
    rules: {
      // Đọc từ `formValues` chứ không từ closure: rule chạy lúc submit phải thấy
      // giá trị mới nhất của ô "từ"
      validate: (value, formValues) => {
        const from = (formValues as Record<string, number | null>)[minName] ?? null;
        const to = value as number | null;
        return from === null || to === null || from <= to || 'Số tháng "đến" phải lớn hơn hoặc bằng "từ"';
      },
    },
  });

  const error = minField.fieldState.error?.message ?? maxField.fieldState.error?.message;
  const preview = previewOf(min ?? null, max ?? null);

  const input = (controller: typeof minField, label: string) => (
    <InputNumber<number>
      {...controller.field}
      aria-label={label}
      status={controller.fieldState.error ? "error" : undefined}
      disabled={disabled}
      min={0}
      max={MAX_MONTHS}
      precision={0}
      controls={false}
      placeholder="—"
      style={{ width: 72 }}
      className="[&_input]:text-center [&_input]:font-semibold"
    />
  );

  return (
    <FormItemLayout
      label="Dự kiến có hàng sau"
      error={error}
      helpText="Hiện trên thẻ và trang sản phẩm khi hết hàng hoặc là 取り寄せ品. Nhập một ô là đủ; để trống cả hai thì không hiện."
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        {input(minField, "Từ bao nhiêu tháng")}
        <span className="text-muted" aria-hidden>
          –
        </span>
        {input(maxField, "Đến bao nhiêu tháng")}
        <span className="text-content text-sm">tháng</span>

        <span
          className={
            preview
              ? "bg-brand-soft text-brand ms-2 rounded-full px-3 py-1 text-xs font-medium"
              : "text-muted ms-2 text-xs"
          }
        >
          {preview ? `Khách thấy: ${preview}` : "Chưa khai — không hiện gì"}
        </span>
      </div>
    </FormItemLayout>
  );
}
