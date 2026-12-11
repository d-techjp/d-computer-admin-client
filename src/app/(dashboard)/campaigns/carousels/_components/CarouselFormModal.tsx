"use client";

import { useEffect, useState } from "react";
import { App, Button, Modal, Switch } from "antd";
import { Controller, useForm, useWatch } from "react-hook-form";

import { createCarousel, updateCarousel } from "@/lib/api/carousels";
import { carouselFilterToQuery } from "@/lib/carouselFilter";
import type { SelectOption } from "@/types/common";
import {
  CAROUSEL_DEFAULT_LIMIT,
  CAROUSEL_MAX_LIMIT,
  type Carousel,
} from "@/types/carousel";

import { CarouselFilterFields } from "./CarouselFilterFields";
import { CarouselInfoFields } from "./CarouselInfoFields";
import { CarouselPreviewPanel } from "./CarouselPreviewPanel";
import {
  EMPTY_FORM,
  toFilter,
  toFormValues,
  toPayload,
  type CarouselFormValues,
} from "./carouselForm";

interface CarouselFormModalProps {
  open: boolean;
  /** `undefined` = tạo mới */
  carousel?: Carousel;
  brandOptions: SelectOption[];
  onClose: () => void;
  onSaved: () => void;
}

/** Số sản phẩm xem trước — giữ trong khoảng hợp lệ kể cả khi ô số đang gõ dở */
function previewLimit(value: unknown) {
  const limit = Number(value);
  if (!Number.isFinite(limit) || limit < 1) return CAROUSEL_DEFAULT_LIMIT;
  return Math.min(Math.floor(limit), CAROUSEL_MAX_LIMIT);
}

/**
 * Tạo/sửa carousel. Admin không chọn tay từng sản phẩm mà đặt bộ lọc, nên form chia
 * hai cột: trái là thông tin + bộ lọc, phải là danh sách sản phẩm carousel sẽ ra —
 * tự cập nhật theo bộ lọc để thấy ngay kết quả trước khi lưu.
 */
export function CarouselFormModal({
  open,
  carousel,
  brandOptions,
  onClose,
  onSaved,
}: CarouselFormModalProps) {
  const { message } = App.useApp();
  const [submitting, setSubmitting] = useState(false);

  const { control, handleSubmit, reset } = useForm<CarouselFormValues>({
    defaultValues: EMPTY_FORM,
  });

  // Nạp lại form mỗi lần mở hoặc đổi record đang sửa.
  const openKey = open ? (carousel?.id ?? "new") : undefined;
  useEffect(() => {
    if (!openKey) return;
    queueMicrotask(() => reset(carousel ? toFormValues(carousel) : EMPTY_FORM));
  }, [carousel, openKey, reset]);

  const values = useWatch({ control });
  const filterQuery = carouselFilterToQuery(
    toFilter({ ...EMPTY_FORM, ...values }),
  );

  const onSubmit = handleSubmit(async (formValues) => {
    setSubmitting(true);
    try {
      const payload = toPayload(formValues);
      if (carousel) {
        await updateCarousel(carousel.id, payload);
      } else {
        await createCarousel(payload);
      }
      message.success(
        carousel ? `Đã cập nhật ${formValues.name}` : "Đã tạo carousel mới",
      );
      onSaved();
      onClose();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "Không lưu được carousel",
      );
    } finally {
      setSubmitting(false);
    }
  });

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Controller
        name="isActive"
        control={control}
        render={({ field }) => (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Switch
              checked={!!field.value}
              onChange={field.onChange}
              size="small"
            />
            <span className="text-fg">Hiển thị trên storefront</span>
          </label>
        )}
      />
      <div className="flex gap-2">
        <Button onClick={onClose}>Huỷ</Button>
        <Button
          type="primary"
          loading={submitting}
          onClick={() => void onSubmit()}
        >
          {carousel ? "Lưu thay đổi" : "Tạo carousel"}
        </Button>
      </div>
    </div>
  );

  return (
    <Modal
      title={carousel ? `Chỉnh sửa “${carousel.name}”` : "Tạo carousel"}
      open={open}
      onCancel={onClose}
      footer={footer}
      destroyOnHidden
      width="min(1180px, calc(100vw - 32px))"
      style={{ top: 20, paddingBottom: 20 }}
      styles={{
        content: { overflow: "hidden", padding: 0 },
        header: {
          marginBottom: 0,
          padding: "18px 56px 14px 24px",
          borderBottom: "1px solid var(--border-base)",
        },
        body: { padding: 0 },
        footer: {
          margin: 0,
          padding: "12px 24px",
          borderTop: "1px solid var(--border-base)",
        },
      }}
    >
      {/* Desktop: hai cột cuộn độc lập, cột xem trước luôn đứng yên bên phải.
          Màn hẹp: xếp chồng và cuộn chung cả modal. */}
      <div className="bg-page grid max-h-[calc(100vh-170px)] grid-cols-1 overflow-y-auto lg:h-[calc(100vh-170px)] lg:grid-cols-[minmax(0,1fr)_460px] lg:overflow-hidden">
        <div className="space-y-4 p-4 lg:overflow-y-auto lg:p-5">
          <CarouselInfoFields control={control} />
          <CarouselFilterFields control={control} brandOptions={brandOptions} />
        </div>
        <div className="min-h-[420px] p-4 lg:min-h-0 lg:py-5 lg:pl-0 lg:pr-5">
          <CarouselPreviewPanel
            filterQuery={filterQuery}
            limit={previewLimit(values.itemLimit)}
          />
        </div>
      </div>
    </Modal>
  );
}

export default CarouselFormModal;
