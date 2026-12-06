"use client";

import { useEffect, useState } from "react";
import { App, Modal } from "antd";
import { useForm } from "react-hook-form";

import { CheckboxField, TextAreaField, TextField } from "@/components/form/fields";
import { createAttribute, updateAttribute } from "@/lib/api/attributes";
import type { ProductAttribute } from "@/types/attribute";

interface FormValues {
  code: string;
  name: string;
  allowMultiple: boolean;
  /** Chỉ khi tạo mới: mỗi dòng một giá trị */
  valuesText: string;
}

const CODE_PATTERN = /^[a-z0-9_]{2,50}$/;

function toFormValues(attribute?: ProductAttribute): FormValues {
  return {
    code: attribute?.code ?? "",
    name: attribute?.name ?? "",
    allowMultiple: attribute?.allowMultiple ?? false,
    valuesText: "",
  };
}

/** Tạo / sửa thông tin thuộc tính. Giá trị của thuộc tính đã có sửa ở `AttributeValuesModal`. */
export function AttributeFormModal({
  open,
  attribute,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** `undefined` = tạo mới */
  attribute?: ProductAttribute;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { message } = App.useApp();
  const [saving, setSaving] = useState(false);
  const { control, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: toFormValues(attribute),
  });

  useEffect(() => {
    if (open) reset(toFormValues(attribute));
  }, [open, attribute, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      const payload = {
        code: values.code.trim(),
        name: values.name.trim(),
        allowMultiple: values.allowMultiple,
      };
      if (attribute) {
        await updateAttribute(attribute.id, payload);
      } else {
        const lines = values.valuesText.split("\n").map((line) => line.trim());
        await createAttribute({
          ...payload,
          values: [...new Set(lines.filter(Boolean))],
        });
      }
      message.success(attribute ? "Đã cập nhật thuộc tính" : "Đã tạo thuộc tính");
      onSaved();
      onClose();
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không lưu được thuộc tính");
    } finally {
      setSaving(false);
    }
  });

  return (
    <Modal
      open={open}
      title={attribute ? `Sửa thuộc tính: ${attribute.name}` : "Thêm thuộc tính"}
      okText="Lưu"
      confirmLoading={saving}
      onOk={onSubmit}
      onCancel={onClose}
      destroyOnHidden
    >
      <form className="space-y-4 pt-2" onSubmit={onSubmit}>
        <TextField
          name="name"
          control={control}
          label="Tên hiển thị"
          required
          placeholder="Socket"
          rules={{ required: "Vui lòng nhập tên" }}
          disabled={saving}
        />
        <TextField
          name="code"
          control={control}
          label="Mã"
          required
          placeholder="socket"
          helpText="a–z, 0–9, dấu _ — dùng nội bộ, không trùng"
          rules={{
            required: "Vui lòng nhập mã",
            pattern: {
              value: CODE_PATTERN,
              message: "Chỉ gồm a–z, 0–9, dấu _ (2–50 ký tự)",
            },
          }}
          disabled={saving}
        />
        <CheckboxField
          name="allowMultiple"
          control={control}
          label="Nhiều giá trị"
          text="Một sản phẩm mang được nhiều giá trị (vd. tản nhiệt hỗ trợ nhiều socket)"
          disabled={saving}
        />
        {!attribute && (
          <TextAreaField
            name="valuesText"
            control={control}
            label="Giá trị ban đầu"
            rows={6}
            placeholder={"LGA 1851\nLGA 1700\nAM5"}
            helpText="Mỗi dòng một giá trị, thứ tự dòng = thứ tự hiển thị trong bộ lọc"
            disabled={saving}
          />
        )}
      </form>
    </Modal>
  );
}
