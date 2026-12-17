"use client";

import { useState } from "react";
import { App, DatePicker, Modal } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { Controller, useForm } from "react-hook-form";

import { CheckboxField, TextField } from "@/components/form/fields";
import { FormItemLayout } from "@/components/form/FormItemLayout";
import { createApiKey } from "@/lib/api/apiKeys";
import type { CreatedApiKey } from "@/types/apiKey";

interface CreateApiKeyFormValues {
  name: string;
  expiresOn: Dayjs | null;
  canWrite: boolean;
}

interface CreateApiKeyModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (apiKey: CreatedApiKey) => void;
}

export function CreateApiKeyModal({ open, onClose, onCreated }: CreateApiKeyModalProps) {
  const { message } = App.useApp();
  const [submitting, setSubmitting] = useState(false);
  const { control, handleSubmit, reset } = useForm<CreateApiKeyFormValues>({
    defaultValues: { name: "", expiresOn: null, canWrite: false },
  });

  const onSubmit = handleSubmit(async ({ name, expiresOn, canWrite }) => {
    setSubmitting(true);
    try {
      const created = await createApiKey({
        name: name.trim(),
        // Dùng được hết ngày đã chọn
        expiresAt: expiresOn?.endOf("day").toISOString(),
        canWrite,
      });
      onCreated(created);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không tạo được key");
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Modal
      title="Tạo API key"
      open={open}
      okText="Tạo key"
      cancelText="Huỷ"
      confirmLoading={submitting}
      onOk={() => void onSubmit()}
      onCancel={onClose}
      afterClose={() => reset()}
    >
      <form onSubmit={onSubmit} className="space-y-4 py-2">
        <TextField
          name="name"
          control={control}
          label="Tên"
          required
          placeholder="Máy shop Osaka"
          helpText="Để biết key này đang dùng ở máy nào"
          rules={{
            validate: (value) =>
              (typeof value === "string" && value.trim() !== "") || "Nhập tên cho key",
            maxLength: { value: 100, message: "Tối đa 100 ký tự" },
          }}
        />
        <CheckboxField
          name="canWrite"
          control={control}
          label="Quyền ghi"
          text="Cho phép đẩy hàng lên web"
          helpText="Tạo sản phẩm nháp chờ duyệt và nhập / xuất kho. Không tick thì key chỉ đọc."
          disabled={submitting}
        />
        <Controller
          name="expiresOn"
          control={control}
          render={({ field }) => (
            <FormItemLayout
              label="Ngày hết hạn"
              htmlFor="expiresOn"
              helpText="Bỏ trống = dùng được tới khi thu hồi"
            >
              <DatePicker
                id="expiresOn"
                className="w-full"
                format="DD/MM/YYYY"
                value={field.value}
                onChange={field.onChange}
                disabledDate={(date) => date.isBefore(dayjs(), "day")}
              />
            </FormItemLayout>
          )}
        />
      </form>
    </Modal>
  );
}
