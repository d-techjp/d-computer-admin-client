"use client";

import type { ReactNode } from "react";
import { Button, Input } from "antd";
import { Info, Mail, Plus, Trash2 } from "lucide-react";
import { Controller, useFieldArray, type Control } from "react-hook-form";

/** useFieldArray chỉ làm việc với mảng object, nên bọc mỗi email thành `{ value }` */
export interface NotificationFormValues {
  orderNotifyEmails: { value: string }[];
  contactNotifyEmails: { value: string }[];
}

const EMAIL_PATTERN = /^\s*[^\s@]+@[^\s@]+\.[^\s@]+\s*$/;

interface EmailListSectionProps {
  control: Control<NotificationFormValues>;
  name: keyof NotificationFormValues;
  title: string;
  max: number;
  placeholder: string;
  /** Hiện khi danh sách rỗng: nói rõ khi đó hệ thống làm gì */
  emptyText: string;
  /** Ghi chú dưới khối: khi nào thư được gửi */
  note: ReactNode;
  disabled: boolean;
}

/** Một danh sách hộp thư nhận thông báo: thêm/xoá từng dòng, có giới hạn số lượng */
export function EmailListSection({
  control,
  name,
  title,
  max,
  placeholder,
  emptyText,
  note,
  disabled,
}: EmailListSectionProps) {
  const { fields, append, remove } = useFieldArray({ control, name });
  const full = fields.length >= max;

  return (
    <div className="space-y-2">
      <section className="bg-card border-line shadow-card divide-line divide-y overflow-hidden rounded-lg border">
        <div className="text-muted bg-subtle flex items-center justify-between px-4 py-1.5 text-[11px] font-semibold tracking-wide uppercase">
          <span>{title}</span>
          <span className="tabular-nums">
            {fields.length}/{max}
          </span>
        </div>

        {fields.length === 0 ? (
          <p className="text-muted px-4 py-3 text-sm italic">{emptyText}</p>
        ) : null}

        {fields.map((field, index) => (
          <Controller
            key={field.id}
            name={`${name}.${index}.value`}
            control={control}
            rules={{
              required: "Nhập email hoặc xoá dòng này",
              pattern: { value: EMAIL_PATTERN, message: "Email không hợp lệ" },
            }}
            render={({ field: input, fieldState }) => (
              <div className="px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Input
                    {...input}
                    prefix={<Mail size={14} className="text-muted" />}
                    placeholder={placeholder}
                    status={fieldState.error ? "error" : undefined}
                    disabled={disabled}
                    aria-label={`${title} ${index + 1}`}
                  />
                  <Button
                    type="text"
                    danger
                    aria-label={`Xoá email ${index + 1}`}
                    icon={<Trash2 size={15} />}
                    disabled={disabled}
                    onClick={() => remove(index)}
                  />
                </div>
                {fieldState.error ? (
                  <p className="text-danger mt-1 text-xs">
                    {fieldState.error.message}
                  </p>
                ) : null}
              </div>
            )}
          />
        ))}

        <div className="px-4 py-2">
          <Button
            type="link"
            size="small"
            className="!px-0"
            icon={<Plus size={14} />}
            disabled={disabled || full}
            onClick={() => append({ value: "" })}
          >
            {full ? `Tối đa ${max} email` : "Thêm email"}
          </Button>
        </div>
      </section>

      <p className="text-muted flex items-start gap-1.5 text-xs">
        <Info size={13} className="mt-px shrink-0" />
        <span>{note}</span>
      </p>
    </div>
  );
}
