"use client";

import { LayoutTemplate } from "lucide-react";
import type { Control } from "react-hook-form";

import { TextAreaField, TextField } from "@/components/form/fields";
import { CAROUSEL_MAX_LIMIT } from "@/types/carousel";

import type { CarouselFormValues } from "./carouselForm";
import { FormSection } from "./FormSection";

/** Những gì khách thấy: tên, phụ đề, mô tả, banner và số sản phẩm trên trang chủ */
export function CarouselInfoFields({
  control,
}: {
  control: Control<CarouselFormValues>;
}) {
  return (
    <FormSection
      icon={LayoutTemplate}
      title="Thông tin hiển thị"
      description="Tiêu đề và nội dung khách thấy trên storefront."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          name="name"
          control={control}
          label="Tên carousel"
          required
          placeholder="VD: Sản phẩm nổi bật"
          rules={{ required: "Vui lòng nhập tên carousel" }}
        />
        <TextField
          name="slug"
          control={control}
          label="Slug"
          placeholder="Tự sinh từ tên nếu bỏ trống"
        />
      </div>

      <TextField
        name="subtitle"
        control={control}
        label="Phụ đề"
        placeholder="Dòng ngắn hiển thị cạnh tiêu đề"
        rules={{ maxLength: { value: 255, message: "Tối đa 255 ký tự" } }}
      />

      <TextAreaField
        name="description"
        control={control}
        label="Mô tả"
        rows={2}
        placeholder="Hiển thị ở đầu trang danh sách khi khách bấm “Xem tất cả”"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
        <TextField
          name="imageUrl"
          control={control}
          label="Ảnh banner"
          placeholder="https://..."
        />
        <TextField
          name="itemLimit"
          control={control}
          label="Số sản phẩm"
          type="number"
          min={1}
          max={CAROUSEL_MAX_LIMIT}
          helpText={`Trên trang chủ, tối đa ${CAROUSEL_MAX_LIMIT}`}
          rules={{
            required: "Vui lòng nhập số sản phẩm",
            min: { value: 1, message: "Tối thiểu 1 sản phẩm" },
            max: {
              value: CAROUSEL_MAX_LIMIT,
              message: `Tối đa ${CAROUSEL_MAX_LIMIT} sản phẩm`,
            },
          }}
        />
      </div>
    </FormSection>
  );
}
